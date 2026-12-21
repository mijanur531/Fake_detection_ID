# VeriDoc Lab — Django 5 + DRF + JWT + SQLite Backend (100% Free)

Free, zero-config backend designed to run locally or on free Python hosts (Render, PythonAnywhere, Railway) using built-in **SQLite (`db.sqlite3`)**, **SimpleJWT** authentication, and a **pure-Python + Pillow** forensic ELA engine (no paid APIs, no PostgreSQL or Redis required for local/free mode).

## Quick Start (Single-Server Frontend + Backend on Port 8000)

```bash
# 1. Build the React frontend once (in repo root) so Django serves the UI at /
npm install && npm run build

# 2. Start Django 5 + DRF + SimpleJWT + SQLite
cd backend
python -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
python manage.py makemigrations accounts verification
python manage.py migrate
python manage.py runserver 8000
```

Open **`http://127.0.0.1:8000/`** — Django serves the full React website at `/` and automatically connects the frontend to `/api/v1/`.

### Alternative: Zero-Install FastAPI + SQLite Dev Runner (Used in Offline Sandboxes)

If `pip install` cannot reach PyPI, you can run the exact same `/api/v1/` endpoints, SPA frontend hosting, and SQLite schema using the included `dev_server.py`:

```bash
uvicorn dev_server:app --host 0.0.0.0 --port 8000
```

## Run Unit Tests (Zero Extra Dependencies Needed)

```bash
python3 -m unittest discover -s tests -v
```

## REST API Endpoints (`/api/v1/`)

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/v1/health/` | Public | SQLite readiness check |
| `GET` | `/api/v1/compliance/rules/` | Public | Indian, Foreign, Internal & Judicial rules |
| `POST` | `/api/v1/auth/register/` | Public | Gmail/email signup → returns JWT pair |
| `POST` | `/api/v1/auth/login/` | Public | Gmail/email login → returns JWT pair |
| `POST` | `/api/v1/auth/otp/request/` | Public | Indian `+91` mobile OTP request (sandbox OTP in dev) |
| `POST` | `/api/v1/auth/otp/verify/` | Public | Verify 6-digit OTP → returns JWT pair |
| `POST` | `/api/v1/auth/token/refresh/` | Public | Rotate refresh token |
| `POST` | `/api/v1/auth/logout/` | Bearer | Blacklist refresh token |
| `GET` | `/api/v1/auth/me/` | Bearer | Current user profile (masked mobile) |
| `POST` | `/api/v1/verify/upload/` | Bearer | Run Pillow ELA + Blur + Glare + 8×8 grid |
| `GET` | `/api/v1/verify/status/<uuid>/` | Bearer | Retrieve verification result |
| `GET` | `/api/v1/verify/history/` | Bearer | Paginated audit history |
| `PATCH` | `/api/v1/verify/status/<uuid>/review/` | Auditor/Admin | Override verdict with audit trail |
| `DELETE` | `/api/v1/verify/status/<uuid>/` | Owner/Auditor | Right-to-Erasure delete (media + DB) |

## Free Production Checklist
- Set `DJANGO_DEBUG=False`, a strong `DJANGO_SECRET_KEY`, and `EXPOSE_SANDBOX_OTP=False`.
- Connect an SMS provider (e.g., MSG91 / AWS SNS) in `accounts/views.py` for real OTP delivery.
- Add `https://your-site.netlify.app` to `CORS_ALLOWED_ORIGINS` and paste `https://your-api/api/v1` into the frontend's **Local / Engine Settings** button.
