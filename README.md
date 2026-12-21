# VeriDoc Lab — Fake Government ID Detection Studio

A production-structured, privacy-first **React 19 + Vite 8** web application for forensic identity document inspection—ready to push to **GitHub** and deploy free on **Netlify**, **Vercel**, or **Cloudflare Pages** with zero backend required, and paired with a **free dual-side Django 5 + DRF + SimpleJWT + SQLite backend** in `backend/`.

## Features

- **Forensic Document Inspector (`Verify`)**
  - Drag-and-drop upload (`JPEG` / `PNG` / `WebP`, ≤ 10 MB) — analyzed **100% client-side** in Local Engine mode so uploaded IDs never leave your browser.
  - Built-in fictional specimen ID cards (*Genuine* vs. *Tampered* with realistic JPEG quantization-history splice mismatch).
  - Real fixed-scale **Error Level Analysis (ELA)** with adjustable JPEG quality (`Q=75 / 85 / 90 / 95`).
  - Interactive **Split Curtain**, **ELA Overlay Opacity Slider**, **8×8 Spatial Anomaly Grid**, and **Original** inspection modes.
  - Real **Laplacian 3×3 sharpness** (blur gate) and **RGB → HSV specular glare** detection.
  - Cross-reference chips linking directly to pipeline templates, ICAO 9303 MRZ validation, and Indian/Global legal rules.
  - Export JSON report & print-friendly compliance summary.
- **Timezone Day/Night Theme Scheduler & Upgraded Navbar**
  - Automatically switches between **Light** (`06:00–17:59`) and **Dark** (`18:00–05:59`) based on the user's browser timezone (fallback `Asia/Kolkata`), with manual **Auto / Light / Dark** override saved in `localStorage`.
  - Upgraded navbar tabs with sliding underline hover animation, icon scale, soft tint, and subtle elevation.
- **ICAO Doc 9303 MRZ Validator (`MRZ Check`)**
  - Validates **TD3 (2×44 Passport)** and **TD1 (3×30 ID Card)** lines with `7-3-1 mod 10` weights, **composite check digit**, and chronological date checks.
  - Automatic PII masking (`XXXXX9201`) with cross-reference links to dataset templates and ICAO/foreign rules.
- **Verification Audit Dashboard (`History`)**
  - KPI strip (Total Scans, Genuine %, Manual Review %, Flagged Forged %, avg latency).
  - Verdict filter, **Auditor Review Override** (`Confirmed Genuine` / `Confirmed Fake`), JSON log export, and Right-to-Erasure deletion.
  - Stores **metadata only** (never raw ID image bytes) in `localStorage`.
- **Indian, Foreign, Internal & Judicial Compliance (`Laws & Rules`)**
  - Dedicated 4-tab reference covering **Indian Domestic** (`Aadhaar Act Reg 5 & 6`, `DPDP Act 2023 & Rules 2025`, PAN/Voter/DL/Passport), **Foreign/International** (`ICAO 9303`, `DPDP Sec 16`, `EU/UK GDPR`, `CCPA/CPRA`), **Internal Controls** (`APP-01`–`APP-04`), and **Judicial Penalties** (`BNS 2023 Sec 336/337/338/340`, `IT Act 2000 Sec 66C/66D/72/72A`).
- **Reference Templates & Pipeline Blueprint (`Templates`)**
  - Structured template IDs (`TPL-PIPE-01`–`05` and `TPL-01`–`14`) with license/commercial-safety filters (`All`, `Kaggle`, `Academic`, `Commercial-Safe`, `Non-Commercial`), copyable CLI snippets, and DocTamper non-commercial warnings.
- **India-Region Login / Register / Logout (`Sign In`)**
  - Supports **Gmail/email** authentication and **Indian mobile number (`+91` `[6-9]\d{9}` OTP)** with mandatory DPDP Act 2023 consent checkbox.
  - Runs in local sandbox JWT/OTP mode for zero-cost Netlify demos or connects directly to the Django + DRF + SimpleJWT backend.
- **Dual-Side Free Backend (`backend/`)**
  - Click **Local Engine** in the top navigation bar to switch between client-side inspection and the live **Django 5 + DRF + SimpleJWT + SQLite** API (`/api/v1/`).

## Run Locally

### 1. Frontend (React 19 + Vite 8)
```bash
npm install
npm run dev
```

### 2. Run Directly From the Backend (Frontend + Django + DRF + JWT + SQLite on Port 8000)
Django serves the built React app at `/` and auto-connects it to `/api/v1/` — see [`backend/README.md`](backend/README.md) for the full endpoint table:
```bash
npm install && npm run build   # builds dist/ served directly by backend
cd backend
python -m venv .venv
source .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
python manage.py makemigrations accounts verification
python manage.py migrate
python manage.py runserver 8000
```
Then open **`http://127.0.0.1:8000/`**.

Run zero-dependency backend unit tests:
```bash
python3 -m unittest discover -s backend/tests -v
```

## Deploy Free via GitHub → Netlify

1. Push this repo to **GitHub**.
2. Go to [app.netlify.com](https://app.netlify.com) → **Add new site** → **Import an existing project** → choose your GitHub repo.
3. Netlify automatically detects `netlify.toml`:
   - **Build command:** `npm run build`
   - **Publish directory:** `dist`
   - **Node version:** `22`
4. Click **Deploy site**. Security headers and SPA routing are applied automatically.

## Included Specifications

Full engineering specs and compliance documentation live in `docs/`:
- `docs/plan.txt` — Verified Kaggle & academic datasets, ML lifecycle, Optuna tuning, calibration & compliance.
- `docs/design.txt` — React.js, Django 5, PostgreSQL 16 schema, DRF OpenAPI contract, and S3 SSE-KMS presigned URLs.
- `docs/imp.txt` — Production Python code for Kaggle training, ONNX export, OpenCV/ELA, ICAO MRZ validation, Django/Celery/PII logging, React client, Dockerfiles, Nginx TLS 1.3, and `docker-compose.prod.yml`.
- `docs/COMPLIANCE_AND_LICENSES.md` — Open-source license, free-tier, and regulatory audit.

## Disclaimer

All included specimen cards (`REPUBLIC OF VERIDIA — SPECIMEN ID`) are completely fictional. Local Engine and free SQLite modes perform pixel-level forensic heuristics (ELA, Laplacian sharpness, HSV glare, 8×8 compression variance); connect the ONNX/GPU pipeline in `docs/imp.txt` for deep-learning EfficientNet-B4 classification and PaddleOCR extraction. Legal summaries are technical screening references, not formal legal advice.
