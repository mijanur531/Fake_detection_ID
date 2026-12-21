import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Info,
  Printer,
  Save,
  ScanLine,
  ShieldAlert,
  ShieldCheck,
  Upload,
} from "lucide-react";
import { REASON_LABELS, runLocalForensicAnalysis } from "../lib/forensics";
import { runRemoteApiVerification, submitRemoteReview } from "../lib/storage";

const SPECIMENS = [
  {
    id: "genuine",
    label: "Genuine Specimen",
    tag: "Uniform JPEG Q=92",
    src: "/samples/specimen_genuine.jpg",
    docType: "NATIONAL_ID",
  },
  {
    id: "forged",
    label: "Tampered Specimen",
    tag: "Spliced DOB + Portrait",
    src: "/samples/specimen_forged.jpg",
    docType: "NATIONAL_ID",
  },
];

const VIEW_MODES = [
  { id: "blend", label: "ELA Overlay" },
  { id: "split", label: "Split Curtain" },
  { id: "grid", label: "8×8 Anomaly Grid" },
  { id: "original", label: "Original" },
];

export default function VerifyPage({
  engineSettings,
  sessionAccessToken = "",
  onSaveResult,
  onOpenEngineSettings,
  onNavigate,
  timeZone,
  clockLabel,
  resolvedTheme,
  themePref,
}) {
  const [docType, setDocType] = useState("NATIONAL_ID");
  const [elaQuality, setElaQuality] = useState(90);
  const [activeSrc, setActiveSrc] = useState(SPECIMENS[1].src);
  const [activeFile, setActiveFile] = useState(null);
  const [activeSpecimenId, setActiveSpecimenId] = useState("forged");
  const [dragging, setDragging] = useState(false);

  const [status, setStatus] = useState("IDLE");
  const [result, setResult] = useState(null);
  const [savedId, setSavedId] = useState(null);
  const [reviewSaving, setReviewSaving] = useState(false);
  const [error, setError] = useState("");

  const [viewMode, setViewMode] = useState("split");
  const [opacity, setOpacity] = useState(72);
  const [splitPos, setSplitPos] = useState(50);

  const objectUrlRef = useRef(null);
  const requestSeqRef = useRef(0);

  // Clean up object URL on unmount
  useEffect(() => {
    return () => {
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    };
  }, []);

  // Auto-run forensic inspection on mount or when backend engine switches
  useEffect(() => {
    if (activeSrc) {
      analyzeSource(activeSrc, activeFile, elaQuality, docType);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engineSettings.mode, engineSettings.apiBaseUrl]);

  async function analyzeSource(src, fileObj, quality, type) {
    const seq = ++requestSeqRef.current;
    setError("");
    setSavedId(null);
    setStatus("PROCESSING");
    try {
      let analysis;
      if (engineSettings.mode === "API" && engineSettings.apiBaseUrl) {
        let uploadFile = fileObj;
        if (!uploadFile) {
          const resp = await fetch(src);
          const blob = await resp.blob();
          uploadFile = new File([blob], "specimen.jpg", { type: blob.type || "image/jpeg" });
        }
        analysis = await runRemoteApiVerification({
          file: uploadFile,
          documentType: type,
          elaQuality: quality,
          apiBaseUrl: engineSettings.apiBaseUrl,
          accessToken: engineSettings.accessToken || sessionAccessToken,
          onStatus: (st) => {
            if (seq === requestSeqRef.current) setStatus(st);
          },
        });
      } else {
        analysis = await runLocalForensicAnalysis(src, {
          elaQuality: quality,
          elaAlpha: 15,
          documentType: type,
        });
      }
      if (seq !== requestSeqRef.current) return;
      setResult(analysis);
      setStatus("COMPLETED");
      if (analysis.gridUrl === null && viewMode === "grid") {
        setViewMode("blend");
      }
    } catch (err) {
      if (seq !== requestSeqRef.current) return;
      setError(err.message || "Forensic analysis failed. Please try another JPEG or PNG image.");
      setStatus("FAILED");
    }
  }

  const handleFileSelected = (file) => {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Only JPEG, PNG, or WebP images are supported.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError("File size must not exceed 10 MB.");
      return;
    }
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    const url = URL.createObjectURL(file);
    objectUrlRef.current = url;
    setActiveSpecimenId(null);
    setActiveFile(file);
    setActiveSrc(url);
    analyzeSource(url, file, elaQuality, docType);
  };

  const handleSpecimenPick = (spec) => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    setActiveSpecimenId(spec.id);
    setActiveFile(null);
    setActiveSrc(spec.src);
    setDocType(spec.docType);
    analyzeSource(spec.src, null, elaQuality, spec.docType);
  };

  const handleQualityChange = (newQ) => {
    setElaQuality(newQ);
    if (activeSrc) {
      analyzeSource(activeSrc, activeFile, newQ, docType);
    }
  };

  const handleSaveHistory = () => {
    if (!result) return;
    onSaveResult(result);
    setSavedId(result.id);
  };

  const handleManualCheckDecision = async (decision) => {
    if (!result) return;
    setReviewSaving(true);
    try {
      if (result.engineMode === "DJANGO_API" && engineSettings.apiBaseUrl) {
        await submitRemoteReview({
          id: result.id,
          reviewDecision: decision,
          apiBaseUrl: engineSettings.apiBaseUrl,
          accessToken: engineSettings.accessToken || sessionAccessToken,
        });
      }
      const updated = { ...result, reviewDecision: decision };
      setResult(updated);
      onSaveResult(updated);
      setSavedId(updated.id);
    } catch (err) {
      setError(err.message);
    } finally {
      setReviewSaving(false);
    }
  };

  const handleExportJson = () => {
    if (!result) return;
    const { originalUrl: _o, heatmapUrl: _h, gridUrl: _g, ...metadataOnly } = result;
    const blob = new Blob([JSON.stringify(metadataOnly, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `veridoc-report-${result.id.slice(0, 8)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const verdictIcon = {
    GENUINE: <CheckCircle2 size={14} />,
    MANUAL_REVIEW: <AlertTriangle size={14} />,
    FORGED: <ShieldAlert size={14} />,
    RESCAN_NEEDED: <ScanLine size={14} />,
  }[result?.verdict];

  const meterColor = {
    GENUINE: "var(--genuine-bar)",
    MANUAL_REVIEW: "var(--review-bar)",
    FORGED: "var(--forged-bar)",
    RESCAN_NEEDED: "var(--rescan-bar)",
  }[result?.verdict] || "var(--accent)";

  return (
    <section aria-labelledby="verify-heading">
      <div className="page-header">
        <div>
          <h1 id="verify-heading" className="page-title">Forensic Document Inspector</h1>
          <p className="page-lead">
            Inspect government ID specimens using fixed-scale Error Level Analysis (ELA), Laplacian blur &amp; HSV glare
            gates, and 8×8 compression anomaly mapping.{" "}
            {engineSettings.mode === "LOCAL"
              ? "Files stay 100% in your browser."
              : "Connected to your live Django/DRF + SQLite API."}
          </p>
          <div className="ref-strip no-print">
            <span className="schedule-banner">
              {resolvedTheme === "dark" ? "Night Theme" : "Day Theme"} • {timeZone} ({clockLabel}) •{" "}
              {themePref === "auto" ? "Auto Schedule 06:00–18:00" : `Manual ${themePref}`}
            </span>
            <button type="button" className="ref-chip" onClick={() => onNavigate?.("methodology")}>
              Ref: TPL-PIPE-01/02
            </button>
            <button type="button" className="ref-chip" onClick={() => onNavigate?.("mrz")}>
              Ref: ICAO 9303 MRZ
            </button>
            <button type="button" className="ref-chip" onClick={() => onNavigate?.("compliance")}>
              Ref: India DPDP &amp; BNS Laws
            </button>
          </div>
        </div>
        {engineSettings.mode === "LOCAL" && (
          <button type="button" className="btn btn-secondary btn-sm no-print" onClick={onOpenEngineSettings}>
            Connect Django API
          </button>
        )}
      </div>

      {/* Upload & Specimen Bar */}
      <div className="ingest-bar no-print">
        <div
          className={`dropzone ${dragging ? "dragging" : ""}`}
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            handleFileSelected(e.dataTransfer.files[0]);
          }}
        >
          <input
            id="id-upload-input"
            className="dropzone-file-input"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            aria-label="Upload identity document image"
            onChange={(e) => handleFileSelected(e.target.files[0])}
          />
          <div className="dropzone-icon">
            <Upload size={20} />
          </div>
          <p className="dropzone-title">
            {activeFile ? activeFile.name : "Drop an ID image or click to browse"}
          </p>
          <p className="dropzone-hint">
            {engineSettings.mode === "API"
              ? `JPEG, PNG, or WebP up to 10 MB • Sent to backend API (${engineSettings.apiBaseUrl})`
              : "JPEG, PNG, or WebP up to 10 MB • Analyzed locally with zero server upload"}
          </p>
        </div>

        <div className="surface specimen-panel">
          <div>
            <p className="section-label">Built-in Fictional Specimens</p>
            <div className="specimen-grid">
              {SPECIMENS.map((spec) => (
                <button
                  key={spec.id}
                  id={`specimen-${spec.id}`}
                  type="button"
                  className={`specimen-btn ${activeSpecimenId === spec.id ? "selected" : ""}`}
                  onClick={() => handleSpecimenPick(spec)}
                >
                  <img src={spec.src} alt={`${spec.label} preview`} className="specimen-thumb" />
                  <span className="specimen-name">{spec.label}</span>
                  <span className="specimen-tag">{spec.tag}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="controls-inline">
            <div style={{ flex: 1 }}>
              <label className="field-label" htmlFor="doc-type-select">Document Type</label>
              <select
                id="doc-type-select"
                className="select-control"
                value={docType}
                onChange={(e) => setDocType(e.target.value)}
              >
                <option value="NATIONAL_ID">National ID</option>
                <option value="PASSPORT">Passport</option>
                <option value="LICENSE">Driver&apos;s License</option>
                <option value="AADHAAR_SPECIMEN">Aadhaar Specimen</option>
                <option value="PAN_SPECIMEN">PAN Specimen</option>
                <option value="OTHER">Other</option>
              </select>
            </div>
            <button
              id="reanalyze-btn"
              type="button"
              className="btn btn-primary"
              disabled={!activeSrc || status === "PROCESSING" || status === "UPLOADING"}
              onClick={() => analyzeSource(activeSrc, activeFile, elaQuality, docType)}
            >
              <ScanLine size={15} /> Re-Analyze
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="alert alert-error" role="alert">
          <AlertTriangle size={18} style={{ flexShrink: 0 }} />
          <span>{error}</span>
        </div>
      )}

      {status === "PROCESSING" || status === "UPLOADING" || status === "PENDING" ? (
        <div className="surface processing-box">
          <div className="spinner" aria-hidden="true" />
          <p style={{ margin: 0, fontWeight: 700 }}>
            {status === "UPLOADING"
              ? "Uploading to backend API..."
              : status === "PENDING"
              ? "Running backend ML + ELA pipeline..."
              : "Computing ELA heatmap, Laplacian sharpness, and 8×8 residual grid..."}
          </p>
        </div>
      ) : result ? (
        <div className="workspace-grid">
          {/* Interactive Forensic Stage */}
          <div className="surface" style={{ overflow: "hidden" }}>
            <div className="viewer-toolbar no-print">
              <div className="segmented" role="tablist" aria-label="Forensic view mode">
                {VIEW_MODES.filter((m) => !(m.id === "grid" && !result.gridUrl)).map((mode) => (
                  <button
                    key={mode.id}
                    id={`view-mode-${mode.id}`}
                    role="tab"
                    aria-selected={viewMode === mode.id}
                    type="button"
                    className={`seg-btn ${viewMode === mode.id ? "active" : ""}`}
                    onClick={() => setViewMode(mode.id)}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <span style={{ fontSize: 12, color: "var(--ink-muted)", fontWeight: 600 }}>ELA Q:</span>
                {[75, 85, 90, 95].map((q) => (
                  <button
                    key={q}
                    type="button"
                    className={`seg-btn mono ${elaQuality === q ? "active" : ""}`}
                    style={{
                      border: "1px solid",
                      borderColor: elaQuality === q ? "var(--accent)" : "var(--border-subtle)",
                      background: elaQuality === q ? "var(--accent-soft)" : "var(--bg-surface)",
                    }}
                    onClick={() => handleQualityChange(q)}
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>

            <div className="stage-frame">
              <img
                src={viewMode === "grid" && result.gridUrl ? result.gridUrl : result.originalUrl}
                alt="Inspected identity document"
                className="stage-img"
              />

              {viewMode === "blend" && result.heatmapUrl && (
                <img
                  src={result.heatmapUrl}
                  alt="Error Level Analysis heatmap overlay"
                  className="stage-overlay"
                  style={{ opacity: opacity / 100 }}
                />
              )}

              {viewMode === "split" && result.heatmapUrl && (
                <>
                  <img
                    src={result.heatmapUrl}
                    alt="ELA heatmap comparison curtain"
                    className="stage-overlay"
                    style={{ clipPath: `inset(0 0 0 ${splitPos}%)` }}
                  />
                  <div className="split-handle" style={{ left: `${splitPos}%` }}>
                    <div className="split-knob" aria-hidden="true">↔</div>
                  </div>
                  <input
                    id="split-curtain-range"
                    className="split-range"
                    type="range"
                    min="0"
                    max="100"
                    value={splitPos}
                    aria-label="Split curtain position between original and ELA heatmap"
                    onChange={(e) => setSplitPos(Number(e.target.value))}
                  />
                </>
              )}

              {(viewMode === "blend" || viewMode === "split") && (
                <div className="stage-legend">
                  <span>LOW</span>
                  <span className="turbo-scale" aria-hidden="true" />
                  <span>HIGH ELA</span>
                </div>
              )}
            </div>

            <div className="viewer-footer">
              {viewMode === "blend" ? (
                <div className="slider-group">
                  <label htmlFor="opacity-slider">ELA Opacity</label>
                  <input
                    id="opacity-slider"
                    className="range-input"
                    type="range"
                    min="0"
                    max="100"
                    value={opacity}
                    onChange={(e) => setOpacity(Number(e.target.value))}
                  />
                  <span className="mono" style={{ fontSize: 12.5, width: 38, textAlign: "right" }}>
                    {opacity}%
                  </span>
                </div>
              ) : viewMode === "split" ? (
                <div className="slider-group">
                  <label htmlFor="split-footer-slider">Split Curtain</label>
                  <input
                    id="split-footer-slider"
                    className="range-input"
                    type="range"
                    min="0"
                    max="100"
                    value={splitPos}
                    onChange={(e) => setSplitPos(Number(e.target.value))}
                  />
                  <span className="mono" style={{ fontSize: 12.5, width: 38, textAlign: "right" }}>
                    {splitPos}%
                  </span>
                </div>
              ) : (
                <span style={{ fontSize: 12.5, color: "var(--ink-muted)" }}>
                  {viewMode === "grid"
                    ? "Numbers show mean fixed-scale ELA (alpha=15) per 8×8 spatial block; outlined cells exceed outlier threshold."
                    : "Unmodified reference frame."}
                </span>
              )}
              <span className="mono" style={{ fontSize: 12, color: "var(--ink-muted)" }}>
                {result.qualityMetrics.originalWidth}×{result.qualityMetrics.originalHeight}px • {result.processingTimeMs} ms
              </span>
            </div>
          </div>

          {/* Right Forensic Verdict Panel */}
          <div className="surface verdict-panel">
            <div className="verdict-top">
              <div>
                <p className="section-label" style={{ marginBottom: 6 }}>Assessment</p>
                <span id="verdict-badge" className={`verdict-badge ${result.verdict}`}>
                  {verdictIcon}
                  {result.verdict.replace("_", " ")}
                </span>
              </div>
              <div className="score-readout">
                <div className="score-number" style={{ color: meterColor }}>
                  {(result.forgeryScore * 100).toFixed(1)}%
                </div>
                <div className="score-caption">
                  {result.engineMode === "DJANGO_API" ? "Calibrated ONNX Prob" : "Anomaly Signal Score"}
                </div>
              </div>
            </div>

            <div>
              <div className="meter-track" aria-label={`Score ${(result.forgeryScore * 100).toFixed(1)} percent`}>
                <div
                  className="meter-fill"
                  style={{ width: `${Math.min(100, result.forgeryScore * 100)}%`, background: meterColor }}
                />
                <span className="meter-tick" style={{ left: "30%" }} />
                <span className="meter-tick" style={{ left: "70%" }} />
              </div>
              <div className="meter-labels">
                <span>0.00 Genuine</span>
                <span>0.30</span>
                <span>0.70</span>
                <span>1.00 Forged</span>
              </div>
            </div>

            <hr className="divider" />

            <div>
              <p className="section-label">Image Quality Gate</p>
              <div className="metrics-grid">
                <div className="metric-item">
                  <div className="metric-key">Laplacian Sharpness</div>
                  <div className="metric-val">
                    {result.qualityMetrics.laplacianVariance}
                    <span className={`pill-mini ${result.qualityMetrics.isBlurry ? "pill-warn" : "pill-ok"}`}>
                      {result.qualityMetrics.isBlurry ? "BLUR" : "OK"}
                    </span>
                  </div>
                </div>
                <div className="metric-item">
                  <div className="metric-key">HSV Specular Glare</div>
                  <div className="metric-val">
                    {(result.qualityMetrics.glareRatio * 100).toFixed(2)}%
                    <span className={`pill-mini ${result.qualityMetrics.glareDetected ? "pill-warn" : "pill-ok"}`}>
                      {result.qualityMetrics.glareDetected ? "HIGH" : "OK"}
                    </span>
                  </div>
                </div>
                {result.forensicStats && (
                  <>
                    <div className="metric-item">
                      <div className="metric-key">Peak / Median ELA</div>
                      <div className="metric-val">
                        {result.forensicStats.hotspotRatio}×
                        <span
                          className={`pill-mini ${
                            result.forensicStats.hotspotRatio > 2.6
                              ? "pill-bad"
                              : result.forensicStats.hotspotRatio > 1.9
                              ? "pill-warn"
                              : "pill-ok"
                          }`}
                        >
                          {result.forensicStats.hotspotRatio > 2.6 ? "SPIKE" : "EVEN"}
                        </span>
                      </div>
                    </div>
                    <div className="metric-item">
                      <div className="metric-key">Anomalous Cells</div>
                      <div className="metric-val">
                        {result.forensicStats.anomalousCells} / 64
                        <span className={`pill-mini ${result.forensicStats.anomalousCells >= 2 ? "pill-bad" : "pill-ok"}`}>
                          {result.forensicStats.anomalousCells >= 2 ? "FLAG" : "CLEAR"}
                        </span>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>

            <div>
              <p className="section-label">Model Engine &amp; Triggered Signals</p>
              <div className="metric-item" style={{ marginBottom: 10 }}>
                <div className="metric-key">Active Inference Model</div>
                <div className="metric-val mono" style={{ fontSize: 12.5 }}>
                  {result.modelVersion}
                </div>
              </div>
              {result.signalContributions && (
                <div className="metrics-grid" style={{ marginBottom: 10 }}>
                  {Object.entries(result.signalContributions).map(([key, val]) => (
                    <div key={key} className="metric-item">
                      <div className="metric-key">{key.replace(/_/g, " ")}</div>
                      <div className="metric-val mono">{(val * 100).toFixed(1)}%</div>
                    </div>
                  ))}
                </div>
              )}
              <ul className="reason-list">
                {result.verdictReasons.map((code) => (
                  <li key={code} className="reason-item">
                    {code.includes("UNIFORM") ? (
                      <ShieldCheck size={14} style={{ color: "var(--genuine-fg)", flexShrink: 0 }} />
                    ) : (
                      <Info size={14} style={{ color: "var(--accent)", flexShrink: 0 }} />
                    )}
                    <span>{REASON_LABELS[code] || code}</span>
                  </li>
                ))}
              </ul>
            </div>

            {result.ocrData && (
              <div>
                <p className="section-label">Optical &amp; MRZ Summary (Backend)</p>
                <div className="metric-item">
                  <div className="metric-key">
                    {result.ocrData.mrz_detected
                      ? `${result.ocrData.mrz_format} • ${result.ocrData.masked_document_number || "MASKED"}`
                      : "No MRZ Text Submitted"}
                  </div>
                  <div style={{ fontSize: 13, marginTop: 4 }}>
                    MRZ Status:{" "}
                    <strong>
                      {result.ocrData.mrz_valid == null
                        ? "Optical Forensics Only (Use MRZ Check tab to validate MRZ)"
                        : result.ocrData.mrz_valid
                        ? "VALID"
                        : "INVALID"}
                    </strong>
                  </div>
                </div>
              </div>
            )}

            <div className="no-print">
              <p className="section-label">Manual Auditor Decision</p>
              <div className="action-row" style={{ marginBottom: 10 }}>
                <button
                  id="manual-confirm-genuine-btn"
                  type="button"
                  disabled={reviewSaving}
                  className={`btn btn-sm ${result.reviewDecision === "CONFIRMED_GENUINE" ? "btn-primary" : "btn-secondary"}`}
                  onClick={() => handleManualCheckDecision("CONFIRMED_GENUINE")}
                >
                  <CheckCircle2 size={14} /> Confirm Genuine
                </button>
                <button
                  id="manual-confirm-fake-btn"
                  type="button"
                  disabled={reviewSaving}
                  className={`btn btn-sm ${result.reviewDecision === "CONFIRMED_FAKE" ? "btn-danger" : "btn-secondary"}`}
                  onClick={() => handleManualCheckDecision("CONFIRMED_FAKE")}
                >
                  <ShieldAlert size={14} /> Flag as Fake
                </button>
              </div>
              {result.reviewDecision && (
                <div className="alert alert-info" style={{ padding: "8px 12px", fontSize: 12.5, marginBottom: 10 }}>
                  Manual Auditor Verdict Saved:{" "}
                  <strong>{result.reviewDecision === "CONFIRMED_GENUINE" ? "Confirmed Genuine" : "Confirmed Fake"}</strong>
                </div>
              )}
            </div>

            <div className="action-row no-print">
              <button
                id="save-history-btn"
                type="button"
                className="btn btn-primary btn-sm"
                onClick={handleSaveHistory}
                disabled={savedId === result.id}
              >
                <Save size={14} /> {savedId === result.id ? "Saved to Audit" : "Save to History"}
              </button>
              <button id="export-json-btn" type="button" className="btn btn-secondary btn-sm" onClick={handleExportJson}>
                <Download size={14} /> Export JSON
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                style={{ gridColumn: "span 2" }}
                onClick={() => window.print()}
              >
                <Printer size={14} /> Print Compliance Summary
              </button>
            </div>

            {result.engineMode === "LOCAL_CANVAS" && (
              <div className="callout" style={{ fontSize: 12 }}>
                <Info size={15} style={{ flexShrink: 0, marginTop: 1 }} />
                <span>
                  Static Netlify builds run real client-side pixel forensics (ELA, blur, glare, 8×8 grid). Connect the
                  Django + ONNX backend via <strong>Engine Settings</strong> for deep-learning EfficientNet-B4 inference
                  and PaddleOCR extraction.
                </span>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </section>
  );
}
