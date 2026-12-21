import { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, FileCode2, ShieldAlert, ShieldCheck } from "lucide-react";
import { MRZ_SAMPLES, validateMRZ } from "../lib/mrzValidator";

export default function MrzPage({ initialText = "", onNavigate }) {
  const [mrzInput, setMrzInput] = useState(initialText || MRZ_SAMPLES[0].text);

  const result = useMemo(() => validateMRZ(mrzInput), [mrzInput]);

  return (
    <section aria-labelledby="mrz-heading">
      <div className="page-header">
        <div>
          <h1 id="mrz-heading" className="page-title">ICAO Doc 9303 MRZ Validator</h1>
          <p className="page-lead">
            Verify check digits on Passport (TD3, 2×44) and ID Card (TD1, 3×30) Machine Readable Zones using standard
            7-3-1 modular weights, composite verification, and chronological date checks.
          </p>
          <div className="ref-strip">
            <button type="button" className="ref-chip" onClick={() => onNavigate?.("methodology")}>
              Ref: TPL-PIPE-04 (MIDV Note)
            </button>
            <button type="button" className="ref-chip" onClick={() => onNavigate?.("compliance", "foreign")}>
              Ref: Foreign &amp; ICAO Rules
            </button>
          </div>
        </div>
      </div>

      <div className="mrz-grid">
        <div className="surface surface-pad" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div>
            <p className="section-label">Fictional Test Specimens</p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {MRZ_SAMPLES.map((sample) => (
                <button
                  key={sample.id}
                  id={`mrz-sample-${sample.id}`}
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setMrzInput(sample.text)}
                >
                  <FileCode2 size={14} /> {sample.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="field-label" htmlFor="mrz-textarea">Machine Readable Zone Lines</label>
            <textarea
              id="mrz-textarea"
              className="textarea-control"
              rows={5}
              spellCheck={false}
              value={mrzInput}
              onChange={(e) => setMrzInput(e.target.value)}
              placeholder="Paste 2-line TD3 or 3-line TD1 MRZ text..."
            />
          </div>

          <div className="callout">
            <ShieldCheck size={17} style={{ flexShrink: 0, marginTop: 2, color: "var(--accent)" }} />
            <span>
              <strong>PII privacy notice:</strong> Parsing runs 100% locally in JavaScript. Document numbers are masked
              before display (e.g., <code>XXXXX9201</code>), matching the backend <code>PIIMaskingFilter</code> policy.
            </span>
          </div>
        </div>

        <div className="surface surface-pad" style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          {!result.ok ? (
            <div className="alert alert-error" style={{ marginBottom: 0 }}>
              <AlertTriangle size={18} />
              <span>{result.error}</span>
            </div>
          ) : (
            <>
              <div className="verdict-top">
                <div>
                  <p className="section-label" style={{ marginBottom: 6 }}>Format Detected</p>
                  <span style={{ fontWeight: 800, fontSize: 18, letterSpacing: "-0.02em" }}>{result.format}</span>
                </div>
                <span className={`verdict-badge ${result.allValid ? "GENUINE" : "FORGED"}`}>
                  {result.allValid ? <CheckCircle2 size={14} /> : <ShieldAlert size={14} />}
                  {result.allValid ? "CHECKSUMS VALID" : "TAMPERING / ERROR"}
                </span>
              </div>

              <div className="metrics-grid">
                <div className="metric-item">
                  <div className="metric-key">Masked Doc Number</div>
                  <div className="metric-val">{result.maskedDocNo}</div>
                </div>
                <div className="metric-item">
                  <div className="metric-key">Issuing State</div>
                  <div className="metric-val">{result.issuingState}</div>
                </div>
                <div className="metric-item">
                  <div className="metric-key">Date of Birth</div>
                  <div className="metric-val">{result.dob}</div>
                </div>
                <div className="metric-item">
                  <div className="metric-key">Expiry Date</div>
                  <div className="metric-val">{result.expiry}</div>
                </div>
              </div>

              <hr className="divider" />

              <div>
                <p className="section-label">Check Digit Breakdown (Weights 7-3-1 mod 10)</p>
                <div className="table-wrap">
                  <table className="check-table">
                    <thead>
                      <tr>
                        <th>Field</th>
                        <th>Expected</th>
                        <th>Found</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {result.checks.map((chk) => (
                        <tr key={chk.label}>
                          <td>
                            <div style={{ fontWeight: 600 }}>{chk.label}</div>
                            <div className="mono" style={{ fontSize: 11, color: "var(--ink-muted)" }}>
                              idx {chk.range}
                            </div>
                          </td>
                          <td className="mono" style={{ fontWeight: 600 }}>{chk.expected}</td>
                          <td className="mono" style={{ fontWeight: 600 }}>{chk.found}</td>
                          <td>
                            <span className={`pill-mini ${chk.valid ? "pill-ok" : "pill-bad"}`}>
                              {chk.valid ? "PASS" : "MISMATCH"}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {result.warnings.length > 0 && (
                <div>
                  <p className="section-label">Triggered Warnings</p>
                  <ul className="reason-list">
                    {result.warnings.map((w) => (
                      <li key={w} className="reason-item">
                        <AlertTriangle size={14} style={{ color: "var(--forged-fg)", flexShrink: 0 }} />
                        <span>{w}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
