"""Structured Indian, Foreign, Internal & Judicial document rules served by DRF API."""

COMPLIANCE_RULES_PAYLOAD = {
    "disclaimer": (
        "Technical compliance guidance only, not formal legal advice. "
        "Visual ELA screening is preliminary and NOT official UIDAI, NSDL, Passport Seva, or DigiLocker verification."
    ),
    "indian_domestic": [
        {
            "code": "IN-UIDAI-01",
            "title": "Aadhaar Act, 2016 — Consent & Purpose (Reg 5)",
            "summary": "Lawful purpose, prior notice, and informed consent required; never store core biometrics.",
        },
        {
            "code": "IN-UIDAI-02",
            "title": "Aadhaar Redaction & Masking (Reg 6)",
            "summary": "Mask first 8 digits (XXXX XXXX 1234) before publishing, logging, or retaining records.",
        },
        {
            "code": "IN-DPDP-01",
            "title": "DPDP Act, 2023 & DPDP Rules, 2025",
            "summary": "Covers scanned IDs, consent, deletion on withdrawal, 72h breach notice, and Rule 6 masking (effective 13 May 2027).",
        },
    ],
    "foreign_international": [
        {"code": "GL-ICAO-01", "title": "ICAO Doc 9303", "summary": "International MRZ TD1/TD2/TD3 check digit and composite checksum standard."},
        {"code": "IN-FOR-02", "title": "DPDP Act Sec 16", "summary": "Cross-border transfer allowed except to Central Government restricted jurisdictions."},
        {"code": "EU-GDPR-01", "title": "EU/UK GDPR Art. 5, 6 & 17", "summary": "Lawful basis, data minimization, encryption, and Right to Erasure."},
        {"code": "US-CCPA-01", "title": "CCPA/CPRA", "summary": "Sensitive personal information rights and biometric consent restrictions."},
    ],
    "internal_policies": [
        {"code": "APP-01", "title": "Zero-Upload Browser Default", "summary": "Local Engine keeps raw images strictly client-side."},
        {"code": "APP-02", "title": "EXIF Strip & Bomb Defense", "summary": "Magic-byte validation, 10 MB / 25 MP caps, and metadata stripping."},
        {"code": "APP-03", "title": "PII-Masked Logging", "summary": "PIIMaskingFilter scrubs MRZ, Aadhaar, PAN, emails, and Indian mobile numbers."},
        {"code": "APP-04", "title": "Human-in-the-Loop Escalation", "summary": "Borderline scores (0.30–0.70) always require auditor review."},
    ],
    "judicial_penalties": [
        {"statute": "BNS 2023 Sec 336", "offence": "Forgery", "penalty": "Up to 2 yrs / 3 yrs / 7 yrs + fine"},
        {"statute": "BNS 2023 Sec 337 & 338", "offence": "Forgery of public/identity record", "penalty": "Up to 7 yrs / 10 yrs / life + fine"},
        {"statute": "BNS 2023 Sec 340", "offence": "Using forged document as genuine", "penalty": "Same penalty as forgery"},
        {"statute": "IT Act 2000 Sec 66C & 66D", "offence": "Identity theft & personation", "penalty": "Up to 3 yrs + ₹1 lakh fine"},
        {"statute": "IT Act 2000 Sec 72 & 72A", "offence": "Breach of confidentiality", "penalty": "Up to 2–3 yrs / ₹1–5 lakh fine"},
        {"statute": "Aadhaar Act 2016", "offence": "Unlawful collection / unmasked exposure", "penalty": "Civil penalty up to ₹1 crore"},
        {"statute": "DPDP Act 2023 Sec 8(5)/16", "offence": "Security safeguard / transfer breach", "penalty": "Up to ₹250 crore"},
    ],
}
