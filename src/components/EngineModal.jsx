import { useState } from "react";
import { ShieldCheck, Server, X } from "lucide-react";

export default function EngineModal({ settings, onSave, onClose }) {
  const [mode, setMode] = useState(settings.mode || "LOCAL");
  const [apiBaseUrl, setApiBaseUrl] = useState(settings.apiBaseUrl || "");
  const [accessToken, setAccessToken] = useState(settings.accessToken || "");
  const [error, setError] = useState("");

  const handleSave = (e) => {
    e.preventDefault();
    const trimmed = apiBaseUrl.trim();
    if (mode === "API" && !trimmed.startsWith("http") && !trimmed.startsWith("/")) {
      setError("Enter a valid backend URL (e.g., /api/v1 or http://127.0.0.1:8000/api/v1).");
      return;
    }
    onSave({ mode, apiBaseUrl: trimmed || "/api/v1", accessToken: accessToken.trim() });
    onClose();
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="engine-modal-title">
      <div className="surface modal-card">
        <div className="modal-header">
          <h2 id="engine-modal-title" className="modal-title">Forensic Engine Settings</h2>
          <button type="button" className="btn btn-ghost" onClick={onClose} aria-label="Close settings">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSave} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div className="segmented" style={{ width: "100%" }}>
            <button
              type="button"
              className={`seg-btn ${mode === "LOCAL" ? "active" : ""}`}
              style={{ flex: 1, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6 }}
              onClick={() => { setMode("LOCAL"); setError(""); }}
            >
              <ShieldCheck size={14} /> Local Browser Engine
            </button>
            <button
              type="button"
              className={`seg-btn ${mode === "API" ? "active" : ""}`}
              style={{ flex: 1, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6 }}
              onClick={() => {
                setMode("API");
                if (!apiBaseUrl) setApiBaseUrl("/api/v1");
                setError("");
              }}
            >
              <Server size={14} /> Django + DRF API
            </button>
          </div>

          {mode === "LOCAL" ? (
            <div className="callout">
              <ShieldCheck size={18} style={{ flexShrink: 0, marginTop: 2, color: "var(--genuine-fg)" }} />
              <span>
                <strong>Zero-upload privacy mode (recommended for Netlify).</strong> Runs fixed-scale Error Level
                Analysis, Laplacian blur, HSV glare, and 8×8 compression variance entirely in your browser. Uploaded ID
                images never leave your device.
              </span>
            </div>
          ) : (
            <>
              <div>
                <label className="field-label" htmlFor="api-base-url">Backend API Base URL</label>
                <input
                  id="api-base-url"
                  className="input-control mono"
                  type="text"
                  placeholder="/api/v1 or http://127.0.0.1:8000/api/v1"
                  value={apiBaseUrl}
                  onChange={(e) => setApiBaseUrl(e.target.value)}
                />
              </div>
              <div>
                <label className="field-label" htmlFor="api-token">JWT Access Token (optional)</label>
                <input
                  id="api-token"
                  className="input-control mono"
                  type="password"
                  placeholder="eyJhbGciOiJIUzI1NiIs..."
                  value={accessToken}
                  onChange={(e) => setAccessToken(e.target.value)}
                />
              </div>
              <div className="callout">
                <Server size={18} style={{ flexShrink: 0, marginTop: 2, color: "var(--accent)" }} />
                <span>
                  Connects to your deployed Django 5 / DRF + Celery + OpenCV + ONNX backend using{" "}
                  <code>/verify/upload/</code> and backoff polling on <code>/verify/status/&lt;uuid&gt;/</code>.
                </span>
              </div>
            </>
          )}

          {error && <div className="alert alert-error" style={{ marginBottom: 0 }}>{error}</div>}

          <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary">Save Engine</button>
          </div>
        </form>
      </div>
    </div>
  );
}
