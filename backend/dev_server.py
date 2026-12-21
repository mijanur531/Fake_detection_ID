"""
Zero-install FastAPI + SQLite + Pillow + HS256 JWT live backend runner.
Exposes the exact same /api/v1/ contract as the Django 5 + DRF + SimpleJWT
backend so `runserver` works even in offline environments without PyPI access.

Run with:
    uvicorn dev_server:app --host 0.0.0.0 --port 8000
"""
import base64
import hashlib
import hmac
import json
import os
import re
import secrets
import sqlite3
import time
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, Optional

from fastapi import FastAPI, File, Form, Header, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, HTMLResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from veridoc_api.frontend_views import EXTRA_MIMES, SETUP_HTML, render_injected_index, resolve_safe_asset
from verification.forensics import analyze_document_bytes
from verification.mrz_validator import validate_td3_line2
from verification.rules_data import COMPLIANCE_RULES_PAYLOAD

BASE_DIR = Path(__file__).resolve().parent
FRONTEND_DIST_DIR = BASE_DIR.parent / "dist"
FRONTEND_SAMPLES_DIR = BASE_DIR.parent / "public" / "samples"
DB_PATH = BASE_DIR / "db.sqlite3"
MEDIA_ROOT = BASE_DIR / "media"
MEDIA_ROOT.mkdir(parents=True, exist_ok=True)
(MEDIA_ROOT / "aligned").mkdir(parents=True, exist_ok=True)
(MEDIA_ROOT / "heatmaps").mkdir(parents=True, exist_ok=True)

SECRET_KEY = os.getenv("DJANGO_SECRET_KEY", "dev-only-sqlite-secret-change-me")
EXPOSE_SANDBOX_OTP = os.getenv("EXPOSE_SANDBOX_OTP", "True").lower() in ("1", "true", "yes")
INDIAN_MOBILE_RE = re.compile(r"^\+91([6-9]\d{9})$")
EMAIL_RE = re.compile(r"^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$")


def _b64u(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64u_dec(text: str) -> bytes:
    pad = "=" * ((4 - len(text) % 4) % 4)
    return base64.urlsafe_b64decode(text + pad)


def _hash_secret(raw: str, salt: Optional[str] = None) -> str:
    salt_val = salt or secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac("sha256", raw.encode("utf-8"), salt_val.encode("utf-8"), 120_000)
    return f"{salt_val}${dk.hex()}"


def _verify_secret(raw: str, stored: str) -> bool:
    if "$" not in stored:
        return False
    salt_val, _ = stored.split("$", 1)
    return hmac.compare_digest(_hash_secret(raw, salt_val), stored)


def _make_jwt(user_id: str, role: str, token_type: str = "access", ttl_sec: int = 3600) -> str:
    now = int(time.time())
    header = _b64u(json.dumps({"alg": "HS256", "typ": "JWT"}, separators=(",", ":")).encode("utf-8"))
    payload = _b64u(
        json.dumps(
            {
                "sub": user_id,
                "role": role,
                "token_type": token_type,
                "jti": uuid.uuid4().hex,
                "iat": now,
                "exp": now + ttl_sec,
            },
            separators=(",", ":"),
        ).encode("utf-8")
    )
    sig = _b64u(hmac.new(SECRET_KEY.encode("utf-8"), f"{header}.{payload}".encode("utf-8"), hashlib.sha256).digest())
    return f"{header}.{payload}.{sig}"


def _decode_jwt(token: str) -> Dict[str, Any]:
    parts = token.split(".")
    if len(parts) != 3:
        raise HTTPException(status_code=401, detail="Invalid token format.")
    header, payload, sig = parts
    expected = _b64u(hmac.new(SECRET_KEY.encode("utf-8"), f"{header}.{payload}".encode("utf-8"), hashlib.sha256).digest())
    if not hmac.compare_digest(sig, expected):
        raise HTTPException(status_code=401, detail="Invalid token signature.")
    data = json.loads(_b64u_dec(payload).decode("utf-8"))
    if int(data.get("exp", 0)) < int(time.time()):
        raise HTTPException(status_code=401, detail="Token expired.")
    return data


def _db() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    with _db() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS dev_users (
                id TEXT PRIMARY KEY,
                email TEXT UNIQUE,
                mobile_number TEXT UNIQUE,
                full_name TEXT NOT NULL,
                role TEXT NOT NULL DEFAULT 'AUDITOR',
                region TEXT NOT NULL DEFAULT 'IN',
                password_hash TEXT NOT NULL,
                created_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS dev_otps (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                mobile_number TEXT NOT NULL,
                otp_hash TEXT NOT NULL,
                expires_at INTEGER NOT NULL,
                used INTEGER NOT NULL DEFAULT 0
            );
            CREATE TABLE IF NOT EXISTS dev_blacklisted_tokens (
                jti TEXT PRIMARY KEY,
                created_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS dev_verifications (
                id TEXT PRIMARY KEY,
                user_id TEXT,
                document_type TEXT NOT NULL,
                status TEXT NOT NULL,
                verdict TEXT,
                forgery_score REAL,
                verdict_reasons TEXT NOT NULL,
                quality_metrics TEXT NOT NULL,
                ocr_data TEXT NOT NULL,
                aligned_rel TEXT,
                heatmap_rel TEXT,
                model_version TEXT NOT NULL,
                processing_time_ms INTEGER NOT NULL,
                review_decision TEXT,
                review_notes TEXT,
                created_at TEXT NOT NULL
            );
            """
        )


init_db()


def _mask_mobile(mobile: Optional[str]) -> Optional[str]:
    if not mobile:
        return None
    return f"+91-XXXXXX{mobile[-4:]}"


def _serialize_user(row: sqlite3.Row) -> Dict[str, Any]:
    return {
        "id": row["id"],
        "email": row["email"],
        "mobile": _mask_mobile(row["mobile_number"]),
        "full_name": row["full_name"],
        "role": row["role"],
        "region": row["region"],
    }


def _optional_user(authorization: Optional[str]) -> Optional[sqlite3.Row]:
    if not authorization or not authorization.startswith("Bearer "):
        return None
    token = authorization.split(" ", 1)[1].strip()
    claims = _decode_jwt(token)
    with _db() as conn:
        return conn.execute("SELECT * FROM dev_users WHERE id = ?", (claims["sub"],)).fetchone()


def _require_user(authorization: Optional[str]) -> sqlite3.Row:
    user = _optional_user(authorization)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication credentials were not provided.")
    return user


app = FastAPI(title="VeriDoc Lab SQLite API", version="2.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.mount("/media", StaticFiles(directory=str(MEDIA_ROOT)), name="media")


class RegisterBody(BaseModel):
    email: str
    password: str
    full_name: str = ""


class LoginBody(BaseModel):
    email: str
    password: str


class OtpRequestBody(BaseModel):
    mobile: str


class OtpVerifyBody(BaseModel):
    mobile: str
    otp: str
    full_name: str = ""


class RefreshBody(BaseModel):
    refresh: str


class LogoutBody(BaseModel):
    refresh: str = ""


class ReviewBody(BaseModel):
    review_decision: str
    review_notes: str = ""


class MrzBody(BaseModel):
    mrz_text: str


@app.get("/api/v1/health/")
def health():
    with _db() as conn:
        conn.execute("SELECT 1").fetchone()
    return {
        "status": "ok",
        "database": "sqlite3",
        "engine": "fastapi-pillow-sqlite-fallback",
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@app.get("/api/v1/compliance/rules/")
def compliance_rules():
    return COMPLIANCE_RULES_PAYLOAD


@app.get("/api/v1/verify/model-info/")
def model_info():
    from verification.ml_engine import get_model_status

    return get_model_status()


@app.post("/api/v1/auth/register/", status_code=201)
def register(body: RegisterBody):
    email = body.email.strip().lower()
    if not EMAIL_RE.match(email):
        raise HTTPException(status_code=400, detail="Enter a valid Gmail or email address.")
    if len(body.password) < 6:
        raise HTTPException(status_code=400, detail="Password must be at least 6 characters.")
    uid = str(uuid.uuid4())
    now = datetime.now(timezone.utc).isoformat()
    with _db() as conn:
        if conn.execute("SELECT 1 FROM dev_users WHERE email = ?", (email,)).fetchone():
            raise HTTPException(status_code=400, detail="An account with this email already exists.")
        conn.execute(
            "INSERT INTO dev_users (id, email, mobile_number, full_name, role, region, password_hash, created_at) VALUES (?, ?, NULL, ?, 'AUDITOR', 'IN', ?, ?)",
            (uid, email, body.full_name.strip() or email.split("@")[0], _hash_secret(body.password), now),
        )
        row = conn.execute("SELECT * FROM dev_users WHERE id = ?", (uid,)).fetchone()
    return {
        "access": _make_jwt(uid, "AUDITOR", "access", 3600),
        "refresh": _make_jwt(uid, "AUDITOR", "refresh", 86400 * 7),
        "user": _serialize_user(row),
    }


@app.post("/api/v1/auth/login/")
def login(body: LoginBody):
    email = body.email.strip().lower()
    with _db() as conn:
        row = conn.execute("SELECT * FROM dev_users WHERE email = ?", (email,)).fetchone()
    if not row or not _verify_secret(body.password, row["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password.")
    return {
        "access": _make_jwt(row["id"], row["role"], "access", 3600),
        "refresh": _make_jwt(row["id"], row["role"], "refresh", 86400 * 7),
        "user": _serialize_user(row),
    }


@app.post("/api/v1/auth/otp/request/")
def otp_request(body: OtpRequestBody):
    m = INDIAN_MOBILE_RE.match(body.mobile.strip())
    if not m:
        raise HTTPException(status_code=400, detail="Use Indian E.164 format +91XXXXXXXXXX (10 digits starting with 6-9).")
    mobile = f"+91{m.group(1)}"
    code = f"{secrets.randbelow(900000) + 100000}"
    exp = int(time.time()) + 300
    with _db() as conn:
        conn.execute(
            "INSERT INTO dev_otps (mobile_number, otp_hash, expires_at, used) VALUES (?, ?, ?, 0)",
            (mobile, _hash_secret(code), exp),
        )
    resp = {"detail": "OTP generated for India (+91).", "masked": _mask_mobile(mobile), "expires_in_sec": 300}
    if EXPOSE_SANDBOX_OTP:
        resp["dev_otp"] = code
        resp["message"] = "Sandbox OTP generated via SQLite backend (no SMS gateway cost)."
    return resp


@app.post("/api/v1/auth/otp/verify/")
def otp_verify(body: OtpVerifyBody):
    m = INDIAN_MOBILE_RE.match(body.mobile.strip())
    if not m or not re.match(r"^\d{6}$", body.otp.strip()):
        raise HTTPException(status_code=400, detail="Provide valid +91 mobile and 6-digit OTP.")
    mobile = f"+91{m.group(1)}"
    with _db() as conn:
        otp_row = conn.execute(
            "SELECT * FROM dev_otps WHERE mobile_number = ? AND used = 0 ORDER BY id DESC LIMIT 1",
            (mobile,),
        ).fetchone()
        if not otp_row or int(otp_row["expires_at"]) < int(time.time()):
            raise HTTPException(status_code=400, detail="OTP expired or not requested.")
        if not _verify_secret(body.otp.strip(), otp_row["otp_hash"]):
            raise HTTPException(status_code=400, detail="Incorrect OTP code.")
        conn.execute("UPDATE dev_otps SET used = 1 WHERE id = ?", (otp_row["id"],))

        user_row = conn.execute("SELECT * FROM dev_users WHERE mobile_number = ?", (mobile,)).fetchone()
        if not user_row:
            uid = str(uuid.uuid4())
            now = datetime.now(timezone.utc).isoformat()
            conn.execute(
                "INSERT INTO dev_users (id, email, mobile_number, full_name, role, region, password_hash, created_at) VALUES (?, NULL, ?, ?, 'AUDITOR', 'IN', ?, ?)",
                (uid, mobile, body.full_name.strip() or f"User {mobile[-4:]}", _hash_secret(secrets.token_hex(16)), now),
            )
            user_row = conn.execute("SELECT * FROM dev_users WHERE id = ?", (uid,)).fetchone()
    return {
        "access": _make_jwt(user_row["id"], user_row["role"], "access", 3600),
        "refresh": _make_jwt(user_row["id"], user_row["role"], "refresh", 86400 * 7),
        "user": _serialize_user(user_row),
    }


@app.post("/api/v1/auth/token/refresh/")
def refresh_token(body: RefreshBody):
    claims = _decode_jwt(body.refresh)
    if claims.get("token_type") != "refresh":
        raise HTTPException(status_code=401, detail="Invalid refresh token.")
    with _db() as conn:
        if conn.execute("SELECT 1 FROM dev_blacklisted_tokens WHERE jti = ?", (claims["jti"],)).fetchone():
            raise HTTPException(status_code=401, detail="Token has been blacklisted.")
    return {"access": _make_jwt(claims["sub"], claims.get("role", "AUDITOR"), "access", 3600)}


@app.post("/api/v1/auth/logout/")
def logout(body: LogoutBody):
    if body.refresh:
        try:
            claims = _decode_jwt(body.refresh)
            with _db() as conn:
                conn.execute(
                    "INSERT OR IGNORE INTO dev_blacklisted_tokens (jti, created_at) VALUES (?, ?)",
                    (claims["jti"], datetime.now(timezone.utc).isoformat()),
                )
        except HTTPException:
            pass
    return {"detail": "Logged out."}


@app.get("/api/v1/auth/me/")
def me(authorization: Optional[str] = Header(default=None)):
    return _serialize_user(_require_user(authorization))


def _serialize_verification(row: sqlite3.Row, request: Request) -> Dict[str, Any]:
    base = str(request.base_url).rstrip("/")
    return {
        "id": row["id"],
        "document_type": row["document_type"],
        "status": row["status"],
        "verdict": row["verdict"],
        "forgery_score": row["forgery_score"],
        "verdict_reasons": json.loads(row["verdict_reasons"]),
        "quality_metrics": json.loads(row["quality_metrics"]),
        "ocr_data": json.loads(row["ocr_data"]),
        "aligned_image_url": f"{base}/media/{row['aligned_rel']}" if row["aligned_rel"] else None,
        "ela_heatmap_url": f"{base}/media/{row['heatmap_rel']}" if row["heatmap_rel"] else None,
        "model_version": row["model_version"],
        "processing_time_ms": row["processing_time_ms"],
        "review_decision": row["review_decision"],
        "review_notes": row["review_notes"],
        "created_at": row["created_at"],
    }


@app.post("/api/v1/verify/upload/", status_code=202)
async def upload_verification(
    request: Request,
    original_image: UploadFile = File(...),
    document_type: str = Form("NATIONAL_ID"),
    ela_quality: int = Form(90),
    mrz_text: str = Form(""),
    authorization: Optional[str] = Header(default=None),
):
    user = _optional_user(authorization)
    raw = await original_image.read()
    clamped_q = max(50, min(98, int(ela_quality or 90)))
    try:
        analysis, clean_bytes, heat_bytes = analyze_document_bytes(raw, ela_quality=clamped_q)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    ocr_data = analysis["ocr_data"]
    if mrz_text.strip():
        last_line = [ln.strip() for ln in mrz_text.strip().splitlines() if ln.strip()][-1]
        ocr_data = validate_td3_line2(last_line)

    vid = str(uuid.uuid4())
    aligned_rel = f"aligned/{vid}.jpg"
    heatmap_rel = f"heatmaps/{vid}.jpg"
    (MEDIA_ROOT / aligned_rel).write_bytes(clean_bytes)
    (MEDIA_ROOT / heatmap_rel).write_bytes(heat_bytes)

    now = datetime.now(timezone.utc).isoformat()
    with _db() as conn:
        conn.execute(
            """
            INSERT INTO dev_verifications (
                id, user_id, document_type, status, verdict, forgery_score,
                verdict_reasons, quality_metrics, ocr_data, aligned_rel, heatmap_rel,
                model_version, processing_time_ms, review_decision, review_notes, created_at
            ) VALUES (?, ?, ?, 'COMPLETED', ?, ?, ?, ?, ?, ?, ?, ?, ?, '', '', ?)
            """,
            (
                vid,
                user["id"] if user else None,
                document_type,
                analysis["verdict"],
                analysis["forgery_score"],
                json.dumps(analysis["verdict_reasons"]),
                json.dumps(analysis["quality_metrics"]),
                json.dumps(ocr_data),
                aligned_rel,
                heatmap_rel,
                analysis["model_version"],
                analysis["processing_time_ms"],
                now,
            ),
        )
        row = conn.execute("SELECT * FROM dev_verifications WHERE id = ?", (vid,)).fetchone()
    return _serialize_verification(row, request)


@app.get("/api/v1/verify/status/{vid}/")
def get_verification(vid: str, request: Request):
    with _db() as conn:
        row = conn.execute("SELECT * FROM dev_verifications WHERE id = ?", (vid,)).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Verification record not found.")
    return _serialize_verification(row, request)


@app.get("/api/v1/verify/history/")
def list_history(request: Request, authorization: Optional[str] = Header(default=None)):
    user = _optional_user(authorization)
    with _db() as conn:
        if user:
            rows = conn.execute(
                "SELECT * FROM dev_verifications WHERE user_id = ? OR user_id IS NULL ORDER BY created_at DESC LIMIT 100",
                (user["id"],),
            ).fetchall()
        else:
            rows = conn.execute("SELECT * FROM dev_verifications ORDER BY created_at DESC LIMIT 100").fetchall()
    return [_serialize_verification(r, request) for r in rows]


@app.patch("/api/v1/verify/status/{vid}/review/")
def review_verification(vid: str, body: ReviewBody, request: Request, authorization: Optional[str] = Header(default=None)):
    user = _optional_user(authorization)
    with _db() as conn:
        existing = conn.execute("SELECT * FROM dev_verifications WHERE id = ?", (vid,)).fetchone()
        if not existing:
            raise HTTPException(status_code=404, detail="Verification record not found.")
        if existing["user_id"] and (not user or (user["id"] != existing["user_id"] and user["role"] not in ("ADMIN", "AUDITOR"))):
            raise HTTPException(status_code=403, detail="Authentication required to review this record.")
        conn.execute(
            "UPDATE dev_verifications SET review_decision = ?, review_notes = ? WHERE id = ?",
            (body.review_decision, body.review_notes, vid),
        )
        row = conn.execute("SELECT * FROM dev_verifications WHERE id = ?", (vid,)).fetchone()
    return _serialize_verification(row, request)


@app.delete("/api/v1/verify/status/{vid}/", status_code=204)
def delete_verification(vid: str):
    with _db() as conn:
        row = conn.execute("SELECT aligned_rel, heatmap_rel FROM dev_verifications WHERE id = ?", (vid,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Verification record not found.")
        for rel in (row["aligned_rel"], row["heatmap_rel"]):
            if rel and (MEDIA_ROOT / rel).exists():
                (MEDIA_ROOT / rel).unlink(missing_ok=True)
        conn.execute("DELETE FROM dev_verifications WHERE id = ?", (vid,))
    return None


@app.post("/api/v1/verify/mrz/")
def check_mrz(body: MrzBody):
    lines = [ln.strip() for ln in (body.mrz_text or "").splitlines() if ln.strip()]
    return validate_td3_line2(lines[-1] if lines else "")


@app.get("/{asset_path:path}", include_in_schema=False)
def serve_spa_or_asset(asset_path: str = ""):
    clean = (asset_path or "").lstrip("/")
    if clean.startswith(("api/", "admin/", "media/")):
        raise HTTPException(status_code=404, detail="Endpoint not found.")

    if clean:
        asset = resolve_safe_asset(FRONTEND_DIST_DIR, clean)
        if not asset and clean.startswith("samples/"):
            asset = resolve_safe_asset(FRONTEND_SAMPLES_DIR, clean[len("samples/"):])
        if asset:
            media_type = EXTRA_MIMES.get(asset.suffix.lower())
            return FileResponse(str(asset), media_type=media_type)

    index_file = FRONTEND_DIST_DIR / "index.html"
    if index_file.is_file():
        return HTMLResponse(render_injected_index(index_file, "/api/v1"))
    return HTMLResponse(SETUP_HTML)
