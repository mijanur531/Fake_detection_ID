/**
 * ICAO Doc 9303 MRZ Checksum & Date Logic Validator
 * Mirrors backend/ml_engine/ocr_validator.py exactly.
 * Supports TD3 (44-char Passport) and TD1 (30-char ID Card) including Composite digits.
 */

const WEIGHTS = [7, 3, 1];

export function charValue(ch) {
  if (ch >= "0" && ch <= "9") return ch.charCodeAt(0) - 48;
  if (ch >= "A" && ch <= "Z") return ch.charCodeAt(0) - 55; // A=10 .. Z=35
  return 0; // '<' filler
}

export function computeCheckDigit(field) {
  let total = 0;
  for (let i = 0; i < field.length; i++) {
    total += charValue(field[i]) * WEIGHTS[i % 3];
  }
  return total % 10;
}

export function maskDocumentNumber(raw) {
  const clean = (raw || "").replace(/</g, "").trim();
  if (clean.length <= 4) return "XXXX";
  return "X".repeat(clean.length - 4) + clean.slice(-4);
}

function parseYYMMDD(str, isExpiry = false) {
  if (!/^\d{6}$/.test(str)) return null;
  const yy = Number(str.slice(0, 2));
  const mm = Number(str.slice(2, 4));
  const dd = Number(str.slice(4, 6));
  const curYY = new Date().getFullYear() % 100;
  const century = isExpiry || yy <= curYY ? 2000 : 1900;
  const d = new Date(Date.UTC(century + yy, mm - 1, dd));
  if (d.getUTCMonth() !== mm - 1 || d.getUTCDate() !== dd) return null;
  return d;
}

function formatDate(d) {
  return d ? d.toISOString().slice(0, 10) : "Invalid";
}

function sanitizeLine(raw) {
  return (raw || "").toUpperCase().replace(/[^A-Z0-9<]/g, "");
}

export function validateMRZ(rawInput) {
  const lines = rawInput
    .split(/\r?\n/)
    .map(sanitizeLine)
    .filter((l) => l.length > 0);

  if (lines.length === 0) {
    return { ok: false, error: "Paste a 2-line TD3 Passport MRZ (44 chars/line) or 3-line TD1 ID MRZ (30 chars/line)." };
  }

  // TD3 Passport (2 x 44 chars, or just line 2 pasted)
  const td3Line2 = lines.length === 1 && lines[0].length === 44 ? lines[0] : lines.length >= 2 && lines[1].length === 44 ? lines[1] : null;
  if (td3Line2) {
    const l2 = td3Line2;
    const checks = [
      { label: "Document Number", range: "0–8", value: l2.slice(0, 9), found: l2[9] },
      { label: "Date of Birth", range: "13–18", value: l2.slice(13, 19), found: l2[19] },
      { label: "Expiry Date", range: "21–26", value: l2.slice(21, 27), found: l2[27] },
      { label: "Optional Data", range: "28–41", value: l2.slice(28, 42), found: l2[42] },
      {
        label: "Composite Checksum",
        range: "0–9, 13–19, 21–42",
        value: l2.slice(0, 10) + l2.slice(13, 20) + l2.slice(21, 43),
        found: l2[43],
      },
    ].map((c) => {
      const expected = computeCheckDigit(c.value);
      const isFillerOptional = c.label === "Optional Data" && c.found === "<" && /^<+$/.test(c.value);
      const valid = isFillerOptional || (/\d/.test(c.found) && Number(c.found) === expected);
      return { ...c, expected: isFillerOptional ? "<" : String(expected), valid };
    });

    const dob = parseYYMMDD(l2.slice(13, 19), false);
    const expiry = parseYYMMDD(l2.slice(21, 27), true);
    const warnings = [];
    let dateLogicValid = true;

    if (!dob) {
      dateLogicValid = false;
      warnings.push("Date of Birth could not be parsed as a valid calendar date.");
    }
    if (!expiry) {
      dateLogicValid = false;
      warnings.push("Expiry Date could not be parsed as a valid calendar date.");
    }
    if (dob && expiry && dob >= expiry) {
      dateLogicValid = false;
      warnings.push("Chronological error: Date of Birth is on or after Expiry Date.");
    }
    if (expiry && expiry < new Date()) {
      warnings.push("Document expiry date is in the past.");
    }
    for (const c of checks) {
      if (!c.valid) warnings.push(`Checksum mismatch on ${c.label} (expected ${c.expected}, found ${c.found}).`);
    }

    return {
      ok: true,
      format: "TD3 (Passport)",
      allValid: checks.every((c) => c.valid) && dateLogicValid,
      checksumsValid: checks.every((c) => c.valid),
      dateLogicValid,
      issuingState: l2.slice(10, 13).replace(/</g, "") || "—",
      sex: l2[20] === "<" ? "Unspecified" : l2[20],
      maskedDocNo: maskDocumentNumber(l2.slice(0, 9)),
      dob: formatDate(dob),
      expiry: formatDate(expiry),
      checks,
      warnings,
    };
  }

  // TD1 ID Card (3 x 30 chars, or first 2 lines)
  if (lines.length >= 2 && lines[0].length === 30 && lines[1].length === 30) {
    const l1 = lines[0];
    const l2 = lines[1];
    const checks = [
      { label: "Document Number", range: "L1 5–13", value: l1.slice(5, 14), found: l1[14] },
      { label: "Date of Birth", range: "L2 0–5", value: l2.slice(0, 6), found: l2[6] },
      { label: "Expiry Date", range: "L2 8–13", value: l2.slice(8, 14), found: l2[14] },
      {
        label: "Composite Checksum",
        range: "L1 5–29 + L2 0–6, 8–14, 18–28",
        value: l1.slice(5, 30) + l2.slice(0, 7) + l2.slice(8, 15) + l2.slice(18, 29),
        found: l2[29],
      },
    ].map((c) => {
      const expected = computeCheckDigit(c.value);
      const valid = /\d/.test(c.found) && Number(c.found) === expected;
      return { ...c, expected: String(expected), valid };
    });

    const dob = parseYYMMDD(l2.slice(0, 6), false);
    const expiry = parseYYMMDD(l2.slice(8, 14), true);
    const warnings = [];
    let dateLogicValid = true;
    if (dob && expiry && dob >= expiry) {
      dateLogicValid = false;
      warnings.push("Chronological error: Date of Birth is on or after Expiry Date.");
    }
    if (expiry && expiry < new Date()) {
      warnings.push("Document expiry date is in the past.");
    }
    for (const c of checks) {
      if (!c.valid) warnings.push(`Checksum mismatch on ${c.label} (expected ${c.expected}, found ${c.found}).`);
    }

    return {
      ok: true,
      format: "TD1 (ID Card)",
      allValid: checks.every((c) => c.valid) && dateLogicValid,
      checksumsValid: checks.every((c) => c.valid),
      dateLogicValid,
      issuingState: l1.slice(2, 5).replace(/</g, "") || "—",
      sex: l2[7] === "<" ? "Unspecified" : l2[7],
      maskedDocNo: maskDocumentNumber(l1.slice(5, 14)),
      dob: formatDate(dob),
      expiry: formatDate(expiry),
      checks,
      warnings,
    };
  }

  return {
    ok: false,
    error: `Unrecognized line lengths (${lines.map((l) => l.length).join(", ")}). Expected TD3 (44 chars) or TD1 (30 chars).`,
  };
}

// Verified ICAO Doc 9303 fictional test specimens (computed with real weights [7,3,1])
function buildValidTD3() {
  const doc = "VRD849201";
  const docC = computeCheckDigit(doc);
  const dob = "940718";
  const dobC = computeCheckDigit(dob);
  const exp = "320717";
  const expC = computeCheckDigit(exp);
  const opt = "<<<<<<<<<<<<<<";
  const optC = computeCheckDigit(opt);
  const compSrc = `${doc}${docC}${dob}${dobC}${exp}${expC}${opt}${optC}`;
  const compC = computeCheckDigit(compSrc);
  const l1 = "P<VRDMERCER<<ELENA<<<<<<<<<<<<<<<<<<<<<<<<<<";
  const l2 = `${doc}${docC}VRD${dob}${dobC}F${exp}${expC}${opt}${optC}${compC}`;
  return `${l1}\n${l2}`;
}

function buildTamperedTD3() {
  const valid = buildValidTD3().split("\n");
  // Fraudster changed DOB year 94 -> 88 without recomputing check digits!
  const tamperedL2 = valid[1].slice(0, 13) + "880718" + valid[1].slice(19);
  return `${valid[0]}\n${tamperedL2}`;
}

function buildValidTD1() {
  const doc = "IDV408192";
  const docC = computeCheckDigit(doc);
  const l1 = `IDVRD${doc}${docC}<<<<<<<<<<<<<<<`;
  const dob = "880211";
  const dobC = computeCheckDigit(dob);
  const exp = "300412";
  const expC = computeCheckDigit(exp);
  const opt2 = "<<<<<<<<<<<";
  const compSrc = l1.slice(5, 30) + `${dob}${dobC}` + `${exp}${expC}` + opt2;
  const compC = computeCheckDigit(compSrc);
  const l2 = `${dob}${dobC}M${exp}${expC}VRD${opt2}${compC}`;
  const l3 = "VANCE<<ARTHUR<<<<<<<<<<<<<<<<<";
  return `${l1}\n${l2}\n${l3}`;
}

export const MRZ_SAMPLES = [
  { id: "td3-valid", label: "Valid TD3 Passport", text: buildValidTD3() },
  { id: "td3-tampered", label: "Tampered TD3 (Altered DOB)", text: buildTamperedTD3() },
  { id: "td1-valid", label: "Valid TD1 ID Card", text: buildValidTD1() },
];
