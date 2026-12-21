# VeriDoc Lab — Free-Tier, Open-Source License & Government Compliance Audit

> **Note:** This document is a technical software-licensing and regulatory-design audit, not formal legal advice. Before processing real citizen identity documents in a commercial product, have qualified legal counsel review your deployment and privacy policy.

## 1. Frontend Code & Packages (`veridoc-web/`) — 100% Free & Permissive

| Component | Version / Source | License | Commercial Use | Cost |
| --- | --- | --- | --- | --- |
| React / React DOM | `^19.3.1` | MIT | Yes | Free |
| Vite | `^8.4.5` | MIT | Yes | Free |
| `lucide-react` | `^1.94.0` | ISC | Yes | Free |
| `oxlint` | `^1.98.0` (dev) | MIT | Yes | Free |
| `@vitejs/plugin-react` | `^6.3.1` (dev) | MIT | Yes | Free |
| Google Fonts (`Plus Jakarta Sans`, `JetBrains Mono`) | Google Fonts CDN | SIL OFL 1.1 | Yes | Free |
| Custom SVG Favicon & Vanilla CSS | First-party | Your repo license | Yes | Free |
| Built-in Specimens (`REPUBLIC OF VERIDIA`) | Synthetic fictional | Fictional / No PII | Yes (demo/edu) | Free |

**Verified code checks on `veridoc-web/src/`:**
- Zero paid SDKs, zero analytics/tracking scripts, zero hardcoded API keys or secrets.
- In **Local Browser Engine** mode (default), uploaded images never leave the user's browser and raw image bytes are never stored in `localStorage`.
- Only external runtime request is Google Fonts (`fonts.googleapis.com`). For strict zero-third-party-request deployments (e.g., GDPR-strict EU hosting), self-host the fonts with `@fontsource`.

## 2. Planned Backend, API & ML Pipeline (`docs/plan.txt`, `design.txt`, `imp.txt`)

| Component | License | Commercial Use | Compliance / Gotcha |
| --- | --- | --- | --- |
| Django 5.1 / DRF / `drf-spectacular` | BSD-3-Clause | Yes | Free & permissive |
| `djangorestframework-simplejwt` | MIT | Yes | Free & permissive |
| `django-cors-headers` / `django-storages` | MIT / BSD-3-Clause | Yes | Free & permissive |
| PostgreSQL 16 | PostgreSQL License | Yes | Free & permissive |
| Celery | BSD-3-Clause | Yes | Free & permissive |
| **Redis 7.4+ (`redis:7-alpine`)** | **RSALv2 / SSPLv1** (Redis 8 adds AGPLv3) | Restricted for managed hosting | **Recommendation:** Use **Valkey** (Linux Foundation fork, **BSD-3-Clause**) or pin Redis ≤ 7.2 for strict OSI-open-source compliance. |
| `opencv-python-headless` | MIT wrapper + Apache-2.0 core (FFmpeg wheel: LGPL-2.1) | Yes | Avoid non-headless Linux wheels (include LGPLv3 Qt5) |
| `onnxruntime` | MIT | Yes | Free & permissive |
| `timm` (`tf_efficientnet_b4.ns_jft_in1k`) | Apache-2.0 | Yes | Free & permissive |
| `PaddleOCR` | Apache-2.0 | Yes | Free; keep optional `PyMuPDF` uninstalled (PyMuPDF is AGPL-3.0) |
| `Optuna`, `Albumentations`, `gunicorn`, `sentry-sdk` | MIT | Yes | Free (Sentry SaaS has free tier; self-host or disable DSN if not needed) |
| `Pillow` | HPND (MIT-like) | Yes | Free & permissive |
| `psycopg[binary]` | LGPL-3.0 | Yes (dynamic/library use) | Free; do not statically modify without releasing psycopg changes |
| Nginx | BSD-2-Clause | Yes | Free & permissive |

## 3. Dataset License & Legal Risk Audit

| Dataset | License | Commercial Use? | Action / Guidance |
| --- | --- | --- | --- |
| **FantasyID** (Zenodo `17063366` / `17063494`) | **CC-BY 4.0** | **Yes** (with attribution) | Safe synthetic printed IDs; best primary benchmark |
| **IDSpace** (Hugging Face `cactuslab/IDSpace`) | **CC-BY 4.0** / code Apache-2.0 | **Yes** (with attribution) | Safe synthetic multi-modality benchmark |
| **SIDTD** (`Oriolrt/SIDTD_Dataset`) | **CC-BY 4.0** (repo) / **CC-BY-SA 2.5** (paper) | **Yes** (attribution + ShareAlike caution) | Verify terms before redistributing derivative datasets |
| **MIDV-500 / MIDV-2020** | **CC-BY-SA 2.5** | **Yes** (with attribution + ShareAlike) | Note: "specimen" watermark was digitally removed in MIDV-500; use strictly for verification training/testing, do **not** redistribute altered ID templates |
| **Find It Again!** (ICDAR 2023 SROIE, Kaggle) | *Other (see description)* | Check paper/description | Scanned receipts, no citizen IDs |
| **CASIA 2.0 / CoMoFoD / Columbia** | Academic / Unspecified modern commercial license | **Research / Education** | Safe for learning and evaluation; verify provenance before commercial model shipping |
| **DocTamper** (`qcf-568/DocTamper`) | **Strictly Non-Commercial** | **No** (universities/research only, signed form required) | Do **not** train a commercial SaaS product on DocTamper |
| **PAN-CARD-DATASET** (`nagendra048/pan-card-dataset`) | **Unknown** | **No — High Risk** | Avoid in production/commercial training due to unknown provenance and India DPDP Act 2023 privacy risk |

## 4. Government & Regulatory Compliance (India + Global)

### India — DPDP Act, 2023 & DPDP Rules, 2025
- Requires lawful purpose, clear **notice & informed consent**, data minimization, and security safeguards (**masking** is explicitly listed under DPDP Rule 6, effective 13 May 2027).
- Weak safeguards can attract penalties up to **₹250 crore**.
- **How this project aligns:** Local browser mode processes zero data on servers. The planned Django backend strips EXIF metadata, masks PII in logs (`PIIMaskingFilter` scrubbing both `msg` and `args`), enforces 24-hour S3 SSE-KMS deletion, and provides a Right-to-Erasure `DELETE` endpoint.

### India — Aadhaar Act, 2016 & UIDAI Regulations
- **Regulation 5:** Lawful purpose, notice, and explicit consent before collecting Aadhaar copies.
- **Regulation 6:** Strictly prohibits publishing unmasked Aadhaar numbers—first 8 digits must be masked (`XXXX XXXX 1234`) across both text and QR codes.
- **Core biometrics:** Strictly prohibited from storage or sharing. Civil penalties can reach **₹1 crore**.
- **Critical limit:** Visual ELA/blur/glare checks are **preliminary forensic screening only**, **not** official UIDAI/NSDL/government authentication. Private apps must not claim official verification or query restricted CIDR endpoints without authorized AUA/KUA status or DigiLocker consent.

### India — IT Act, 2000 & Forgery Laws (BNS)
- Defensive verification research using fictional `SPECIMEN` IDs (`REPUBLIC OF VERIDIA`) is completely lawful.
- Never fabricate, modify, sell, or distribute real government IDs or templates mimicking real Indian IDs without watermarks.

### EU (GDPR) & California (CCPA)
- Supported through zero-retention (24h auto-purge), encryption in transit (TLS 1.3) and at rest (SSE-KMS), PII-free logs, and Right-to-Erasure `DELETE` endpoint.
- **Before going live with real user IDs:** Add a Consent Banner, Privacy Policy, Data Processing Notice, and **automatic visual masking** of Aadhaar/PAN/ID digits & QR codes if any image is retained beyond immediate inference.

## 5. Free Hosting & Deployment Tiers

- **GitHub (Free):** Hosts code, `docs/`, and GitHub Actions CI (`2,000` free minutes/month on private repos; unlimited on public repos).
- **Netlify (Free Starter):** Hosts `veridoc-web/dist/` over HTTPS with custom `netlify.toml` headers and SPA redirects (`/* /index.html 200`). Review Netlify's current free-tier bandwidth/commercial terms if you launch a commercial business.
