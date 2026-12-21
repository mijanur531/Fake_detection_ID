/**
 * Structured Indian Domestic, Foreign/International, Internal Policy, and
 * Judicial Penalty Rules for government ID screening & compliance.
 * Matches GET /api/v1/compliance/rules/ in backend/verification/rules_data.py.
 */

export const COMPLIANCE_TABS = [
  { id: "indian", label: "Indian Documents" },
  { id: "foreign", label: "Foreign & Global" },
  { id: "internal", label: "Internal App Rules" },
  { id: "judicial", label: "Judicial & Penalties" },
];

export const INDIAN_RULES = [
  {
    code: "IN-UIDAI-01",
    title: "Aadhaar Act, 2016 — Consent & Purpose (Reg 5)",
    badge: "Mandatory",
    tone: "bad",
    summary:
      "Collecting an Aadhaar card or number requires a lawful purpose, prior notice stating whether submission is voluntary, and explicit informed consent. Core biometrics must never be stored or shared.",
    action: "Always display consent notice before screening; store only masked suffix XXXX XXXX 1234.",
  },
  {
    code: "IN-UIDAI-02",
    title: "Aadhaar Redaction & Masking (Reg 6)",
    badge: "Mandatory",
    tone: "bad",
    summary:
      "Publishing or exposing an unmasked Aadhaar number in electronic or print records is barred. First 8 digits must be masked across card front, back, e-Aadhaar PDF text layers, and older QR codes.",
    action: "Mask before saving logs or exports. Civil penalties under the Aadhaar Act can reach ₹1 crore.",
  },
  {
    code: "IN-DPDP-01",
    title: "DPDP Act, 2023 & Rules, 2025",
    badge: "Statutory",
    tone: "warn",
    summary:
      "Applies to scanned ID images, PDFs, and digital personal data of residents in India (Data Fiduciary duties, notice, consent, deletion on withdrawal, and breach reporting within 72 hours).",
    action: "Rule 6 lists masking as a minimum security safeguard (effective 13 May 2027). Use zero-retention storage.",
  },
  {
    code: "IN-DOC-03",
    title: "PAN, Voter ID, Driving Licence & Passport",
    badge: "Official Check",
    tone: "neutral",
    summary:
      "Governed by the Income Tax Act (1961), Representation of the People Act (1951), Motor Vehicles Act (1988), and Passports Act (1967). Visual ELA screening does NOT confirm government database issuance.",
    action: "For legal KYC, pair screening with authorized DigiLocker, NSDL/Protean, or UIDAI AUA/KUA verification.",
  },
];

export const FOREIGN_RULES = [
  {
    code: "GL-ICAO-01",
    title: "Foreign Passports & Visas — ICAO Doc 9303",
    badge: "Global Std",
    tone: "neutral",
    summary:
      "International Machine Readable Travel Documents follow ICAO Doc 9303 (TD1/TD2/TD3) with modular 7-3-1 check digits and composite checksums. Passing a checksum alone does not prove authenticity against cloned chips.",
    action: "Treat MRZ mismatch as mandatory MANUAL_REVIEW; inspect chip/eMRTD for border or banking KYC.",
  },
  {
    code: "IN-FOR-02",
    title: "Cross-Border Transfers — DPDP Act Sec 16",
    badge: "Negative List",
    tone: "warn",
    summary:
      "Personal data may be transferred outside India except to countries/territories restricted by the Central Government. The Data Fiduciary remains liable for offshore processors and security terms.",
    action: "Prefer India-region hosting (e.g., ap-south-1) or local browser processing for sensitive documents.",
  },
  {
    code: "EU-GDPR-01",
    title: "EU / UK GDPR — Art. 5, 6 & 17",
    badge: "International",
    tone: "neutral",
    summary:
      "Requires lawful basis (consent or statutory obligation), strict purpose limitation, data minimization, encryption in transit/at rest, and Right to Erasure (Art. 17) upon user request.",
    action: "DELETE /api/v1/verify/status/<uuid>/ physically erases media files and DB rows.",
  },
  {
    code: "US-CCPA-01",
    title: "US CCPA / CPRA & Biometric Caution",
    badge: "International",
    tone: "neutral",
    summary:
      "Government ID numbers and facial portraits are Sensitive Personal Information. Users hold rights to know, delete, and limit use; portrait face-matching also triggers state biometric consent rules (e.g., BIPA).",
    action: "No facial recognition/biometric templates are extracted or stored in this application.",
  },
];

export const INTERNAL_RULES = [
  {
    code: "APP-01",
    title: "Zero-Upload Browser Mode (Default)",
    badge: "Active",
    tone: "ok",
    summary:
      "In Local Engine mode on Netlify/GitHub Pages, ELA, Laplacian blur, HSV glare, 8×8 grid, and MRZ checks run purely in JavaScript Canvas. Raw document bytes never leave the user's device.",
    action: "Recommended for education, demos, and privacy-sensitive preliminary inspection.",
  },
  {
    code: "APP-02",
    title: "Strict Upload & EXIF Stripping Gate",
    badge: "Backend",
    tone: "ok",
    summary:
      "Django backend validates JPEG/PNG magic bytes, enforces a 10 MB size cap and 25 MP decompression-bomb limit, applies EXIF orientation correction, and strips GPS/camera EXIF metadata before processing.",
    action: "Prevents polyglot uploads, DoS bombs, and location-metadata leakage.",
  },
  {
    code: "APP-03",
    title: "PII-Masked Logging & 24-Hour Retention",
    badge: "Backend",
    tone: "ok",
    summary:
      "PIIMaskingFilter scrubs MRZ lines, 12-digit Aadhaar-like numbers, PAN codes, emails, and Indian mobile numbers from both record.msg and record.args. Media expires automatically after 24 hours.",
    action: "Never print raw OCR text or unmasked document numbers in logs or analytics.",
  },
  {
    code: "APP-04",
    title: "Human-in-the-Loop Escalation Policy",
    badge: "Mandatory",
    tone: "warn",
    summary:
      "Borderline scores (0.30–0.70), MRZ checksum failures, date logic errors, or blurry/glared captures must route to MANUAL_REVIEW or RESCAN_NEEDED—never silently auto-approved or solely used to punish a user.",
    action: "Auditors record CONFIRMED_GENUINE / CONFIRMED_FAKE decisions with safe notes.",
  },
];

export const JUDICIAL_PENALTIES = [
  {
    law: "Bharatiya Nyaya Sanhita (BNS), 2023 — Sec 336",
    offence: "Forgery (false document / electronic record; replaces IPC 463/465/468)",
    penalty: "Up to 2 yrs (simple), up to 3 yrs (reputation harm), or up to 7 yrs + fine (for cheating)",
  },
  {
    law: "BNS, 2023 — Sec 337 & Sec 338",
    offence: "Forgery of court/public register, official identity record, or valuable security",
    penalty: "Up to 7 yrs (Sec 337) or up to 10 yrs / life + fine (Sec 338)",
  },
  {
    law: "BNS, 2023 — Sec 340",
    offence: "Using a forged document or electronic record as genuine (replaces IPC 471)",
    penalty: "Punished in the same manner as forging the document itself",
  },
  {
    law: "Information Technology Act, 2000 — Sec 66C & 66D",
    offence: "Identity theft & cheating by personation via computer resource",
    penalty: "Up to 3 yrs imprisonment and fine up to ₹1 lakh (per offence)",
  },
  {
    law: "Information Technology Act, 2000 — Sec 72 & 72A",
    offence: "Unauthorized disclosure / breach of confidentiality without consent",
    penalty: "Up to 2 yrs / ₹1 lakh (Sec 72) or up to 3 yrs / ₹5 lakh (Sec 72A)",
  },
  {
    law: "Aadhaar Act, 2016 — UIDAI Regulations 5 & 6",
    offence: "Unlawful collection, biometric storage, or unmasked publication",
    penalty: "Civil penalty up to ₹1 crore (plus statutory offences under the Act)",
  },
  {
    law: "DPDP Act, 2023 — Sec 8(5), 8(6) & 16",
    offence: "Inadequate security safeguards causing breach / unlawful cross-border transfer",
    penalty: "Up to ₹250 crore per contravention (breach notice failure: up to ₹200 crore)",
  },
];
