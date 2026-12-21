"""ICAO Doc 9303 MRZ Checksum & Date Logic Validator (TD3 & TD1)."""
import re
from datetime import date
from typing import Any, Dict, List, Optional

WEIGHTS = (7, 3, 1)


def char_value(ch: str) -> int:
    if ch.isdigit():
        return int(ch)
    if "A" <= ch <= "Z":
        return ord(ch) - ord("A") + 10
    return 0


def compute_check_digit(field: str) -> int:
    return sum(char_value(c) * WEIGHTS[i % 3] for i, c in enumerate(field)) % 10


def mask_doc_number(raw: str) -> str:
    clean = (raw or "").replace("<", "").strip()
    if len(clean) <= 4:
        return "XXXX"
    return "X" * (len(clean) - 4) + clean[-4:]


def _parse_yymmdd(s: str, is_expiry: bool = False) -> Optional[date]:
    if not s.isdigit() or len(s) != 6:
        return None
    yy, mm, dd = int(s[:2]), int(s[2:4]), int(s[4:6])
    century = 2000 if (is_expiry or yy <= date.today().year % 100) else 1900
    try:
        return date(century + yy, mm, dd)
    except ValueError:
        return None


def validate_td3_line2(line2: str) -> Dict[str, Any]:
    clean = re.sub(r"[^A-Z0-9<]", "", (line2 or "").upper())
    if len(clean) != 44:
        return {"mrz_detected": False, "mrz_format": None, "mrz_valid": None, "warnings": ["Expected 44-char TD3 line 2."]}

    warnings: List[str] = []
    checks = [
        ("Document Number", clean[0:9], clean[9]),
        ("Date of Birth", clean[13:19], clean[19]),
        ("Expiry Date", clean[21:27], clean[27]),
        ("Composite", clean[0:10] + clean[13:20] + clean[21:43], clean[43]),
    ]
    for label, value, expected in checks:
        if not expected.isdigit() or compute_check_digit(value) != int(expected):
            warnings.append(f"MRZ checksum mismatch on {label}")

    dob = _parse_yymmdd(clean[13:19], False)
    exp = _parse_yymmdd(clean[21:27], True)
    date_valid = bool(dob and exp and dob < exp)
    if dob and exp and dob >= exp:
        warnings.append("Chronological error: Date of Birth >= Expiry Date")

    return {
        "mrz_detected": True,
        "mrz_format": "TD3",
        "mrz_valid": all("checksum" not in w for w in warnings),
        "date_logic_valid": date_valid,
        "masked_document_number": mask_doc_number(clean[0:9]),
        "warnings": warnings,
    }
