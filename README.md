# VeriDoc Lab — Fake Government ID Detection Studio

A production-structured, privacy-first **React 18 + Vite** web application for forensic identity document inspection—ready to push to **GitHub** and deploy free on **Netlify**, **Vercel**, or **Cloudflare Pages** with zero backend required, and capable of connecting directly to the full **Django 5 + DRF + Celery + OpenCV + ONNX** backend specified in `docs/`.

## Features

- **Forensic Document Inspector (`Verify`)**
  - Drag-and-drop upload (`JPEG` / `PNG` / `WebP`, ≤ 10 MB) — analyzed **100% client-side** in Local Engine mode so uploaded IDs never leave your browser.
  - Built-in fictional specimen ID cards (*Genuine* vs. *Tampered* with realistic JPEG quantization-history splice mismatch).
  - Real fixed-scale **Error Level Analysis (ELA)** with adjustable JPEG quality (`Q=75 / 85 / 90 / 95`).
  - Interactive **Split Curtain**, **ELA Overlay Opacity Slider**, **8×8 Spatial Anomaly Grid**, and **Original** inspection modes.
  - Real **Laplacian 3×3 sharpness** (blur gate) and **RGB → HSV specular glare** detection.
  - Export JSON report & print-friendly compliance summary.
- **ICAO Doc 9303 MRZ Validator (`MRZ Check`)**
  - Validates **TD3 (2×44 Passport)** and **TD1 (3×30 ID Card)** lines with `7-3-1 mod 10` weights, **composite check digit**, and chronological date checks.
  - Automatic PII masking (`XXXXX9201`).
- **Verification Audit Dashboard (`History`)**
  - KPI strip (Total Scans, Genuine %, Manual Review %, Flagged Forged %, avg latency).
  - Verdict filter, **Auditor Review Override** (`Confirmed Genuine` / `Confirmed Fake`), JSON log export, and Right-to-Erasure deletion.
  - Stores **metadata only** (never raw ID image bytes) in `localStorage`.
- **Pipeline & Verified Datasets (`Pipeline & Data`)**
  - 5-stage defense-in-depth architecture, verified Kaggle & raw academic dataset links (`CASIA 2.0`, `CoMoFoD`, `MIDV-500`, `MIDV-2020`, `Find It Again!`, `SIDTD`, `FantasyID`, `DocTamper`, `IDSpace`, `TruFor`), target evaluation metrics, and deployment instructions.
- **Optional Live Django + DRF Backend Mode**
  - Click **Local Engine** in the top navigation bar to switch to your deployed Django 5 / DRF + Celery + OpenCV + ONNX API (`/api/v1/verify/upload/` and backoff polling on `/api/v1/verify/status/<uuid>/`).

## Deploy Free via GitHub → Netlify

1. **Run locally (optional)**
   ```bash
   npm install
   npm run dev
   ```
2. **Push to GitHub**
   ```bash
   git init
   git add .
   git commit -m "Initial VeriDoc Lab release"
   git branch -M main
   git remote add origin https://github.com/<your-username>/veridoc-lab.git
   git push -u origin main
   ```
3. **Import on Netlify**
   - Go to [app.netlify.com](https://app.netlify.com) → **Add new site** → **Import an existing project** → choose your GitHub repo.
   - Netlify automatically detects `netlify.toml`:
     - **Build command:** `npm run build`
     - **Publish directory:** `dist`
     - **Node version:** `22`
   - Click **Deploy site**. Security headers and SPA routing are applied automatically.

## Included Specifications

Full engineering specs and production backend code live in `docs/`:
- `docs/plan.txt` — Verified Kaggle & academic datasets, ML lifecycle, Optuna tuning, calibration & compliance.
- `docs/design.txt` — React.js 18, Django 5, PostgreSQL 16 schema, DRF OpenAPI contract, and S3 SSE-KMS presigned URLs.
- `docs/imp.txt` — Production Python code for Kaggle training, ONNX export, OpenCV/ELA, ICAO MRZ validation, Django/Celery/PII logging, React client, Dockerfiles, Nginx TLS 1.3, and `docker-compose.prod.yml`.

## Disclaimer

All included specimen cards (`REPUBLIC OF VERIDIA — SPECIMEN ID`) are completely fictional. Local Engine mode performs real pixel-level forensic heuristics (ELA, Laplacian sharpness, HSV glare, 8×8 compression variance); connect the Django + ONNX backend for deep-learning EfficientNet-B4 classification and PaddleOCR extraction.
