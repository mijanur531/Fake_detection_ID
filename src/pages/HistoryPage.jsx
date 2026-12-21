import { useMemo, useState } from "react";
import { CheckCircle2, Download, ShieldAlert, Trash2, AlertTriangle, ScanLine } from "lucide-react";

const VERDICT_FILTERS = ["ALL", "GENUINE", "MANUAL_REVIEW", "FORGED", "RESCAN_NEEDED"];

export default function HistoryPage({ history, onUpdateReview, onDeleteRecord, onClearAll }) {
  const [filter, setFilter] = useState("ALL");

  const stats = useMemo(() => {
    const total = history.length;
    const genuine = history.filter((r) => r.verdict === "GENUINE").length;
    const review = history.filter((r) => r.verdict === "MANUAL_REVIEW").length;
    const forged = history.filter((r) => r.verdict === "FORGED").length;
    const avgMs = total
      ? Math.round(history.reduce((sum, r) => sum + (r.processingTimeMs || 0), 0) / total)
      : 0;
    const pct = (count) => (total ? `${Math.round((count / total) * 100)}%` : "0%");
    return {
      total,
      genuinePct: pct(genuine),
      reviewPct: pct(review),
      forgedPct: pct(forged),
      avgMs,
    };
  }, [history]);

  const filtered = useMemo(() => {
    if (filter === "ALL") return history;
    return history.filter((r) => r.verdict === filter);
  }, [history, filter]);

  const handleExportAll = () => {
    const blob = new Blob([JSON.stringify(history, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `veridoc-audit-log-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const badgeIcon = (verdict) => {
    if (verdict === "GENUINE") return <CheckCircle2 size={12} />;
    if (verdict === "FORGED") return <ShieldAlert size={12} />;
    if (verdict === "RESCAN_NEEDED") return <ScanLine size={12} />;
    return <AlertTriangle size={12} />;
  };

  return (
    <section aria-labelledby="history-heading">
      <div className="page-header">
        <div>
          <h1 id="history-heading" className="page-title">Verification Audit Dashboard</h1>
          <p className="page-lead">
            Review saved forensic scan metadata, confirm or override borderline cases, export JSON reports, or erase
            records. Raw ID images are never stored in browser storage.
          </p>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={history.length === 0}
            onClick={handleExportAll}
          >
            <Download size={14} /> Export Log
          </button>
          <button
            type="button"
            className="btn btn-danger btn-sm"
            disabled={history.length === 0}
            onClick={onClearAll}
          >
            <Trash2 size={14} /> Erase All
          </button>
        </div>
      </div>

      {/* KPI Summary Strip (matches DashboardPage -> MetricsSummary in design.txt) */}
      <div className="kpi-strip">
        <div className="surface kpi-card">
          <div className="metric-key">Total Scans</div>
          <div className="kpi-value">{stats.total}</div>
          <div style={{ fontSize: 12, color: "var(--ink-muted)", marginTop: 4 }}>Avg latency: {stats.avgMs} ms</div>
        </div>
        <div className="surface kpi-card">
          <div className="metric-key">Genuine Rate</div>
          <div className="kpi-value" style={{ color: "var(--genuine-fg)" }}>{stats.genuinePct}</div>
          <div style={{ fontSize: 12, color: "var(--ink-muted)", marginTop: 4 }}>Score &lt; 0.30</div>
        </div>
        <div className="surface kpi-card">
          <div className="metric-key">Manual Review</div>
          <div className="kpi-value" style={{ color: "var(--review-fg)" }}>{stats.reviewPct}</div>
          <div style={{ fontSize: 12, color: "var(--ink-muted)", marginTop: 4 }}>0.30 – 0.70 band</div>
        </div>
        <div className="surface kpi-card">
          <div className="metric-key">Flagged Forged</div>
          <div className="kpi-value" style={{ color: "var(--forged-fg)" }}>{stats.forgedPct}</div>
          <div style={{ fontSize: 12, color: "var(--ink-muted)", marginTop: 4 }}>Score &gt; 0.70</div>
        </div>
      </div>

      <div className="surface" style={{ overflow: "hidden" }}>
        <div className="filter-bar">
          <div className="segmented" role="tablist" aria-label="Filter history by verdict">
            {VERDICT_FILTERS.map((vf) => (
              <button
                key={vf}
                type="button"
                role="tab"
                aria-selected={filter === vf}
                className={`seg-btn ${filter === vf ? "active" : ""}`}
                onClick={() => setFilter(vf)}
              >
                {vf.replace("_", " ")}
              </button>
            ))}
          </div>
          <span className="mono" style={{ fontSize: 12, color: "var(--ink-muted)" }}>
            {filtered.length} record{filtered.length === 1 ? "" : "s"}
          </span>
        </div>

        {filtered.length === 0 ? (
          <div style={{ padding: "52px 24px", textAlign: "center", color: "var(--ink-muted)" }}>
            <p style={{ margin: 0, fontWeight: 600, color: "var(--ink-secondary)" }}>No audit records yet</p>
            <p style={{ margin: "6px 0 0", fontSize: 13.5 }}>
              Run a scan on the <strong>Verify</strong> tab and click <strong>Save to History</strong> to populate the
              compliance table.
            </p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="check-table">
              <thead>
                <tr>
                  <th>Scan ID</th>
                  <th>Document</th>
                  <th>Verdict</th>
                  <th>Score</th>
                  <th>Engine</th>
                  <th>Auditor Decision</th>
                  <th>Timestamp</th>
                  <th>Erase</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((rec) => (
                  <tr key={rec.id}>
                    <td className="mono" style={{ fontSize: 12 }}>{rec.id.slice(0, 8)}</td>
                    <td style={{ fontWeight: 600 }}>{(rec.documentType || "OTHER").replace("_", " ")}</td>
                    <td>
                      <span className={`verdict-badge ${rec.verdict}`} style={{ padding: "4px 9px", fontSize: 11 }}>
                        {badgeIcon(rec.verdict)}
                        {rec.verdict.replace("_", " ")}
                      </span>
                    </td>
                    <td className="mono" style={{ fontWeight: 600 }}>
                      {((rec.forgeryScore || 0) * 100).toFixed(1)}%
                    </td>
                    <td className="mono" style={{ fontSize: 11.5, color: "var(--ink-secondary)" }}>
                      {rec.engineMode === "DJANGO_API" ? "ONNX API" : "Local ELA"}
                    </td>
                    <td>
                      <select
                        className="select-control"
                        aria-label={`Auditor decision for ${rec.id.slice(0, 8)}`}
                        style={{ padding: "5px 8px", fontSize: 12.5, minWidth: 162 }}
                        value={rec.reviewDecision || ""}
                        onChange={(e) => onUpdateReview(rec.id, e.target.value)}
                      >
                        <option value="">Pending review</option>
                        <option value="CONFIRMED_GENUINE">Confirmed Genuine</option>
                        <option value="CONFIRMED_FAKE">Confirmed Fake</option>
                      </select>
                    </td>
                    <td className="mono" style={{ fontSize: 11.5, color: "var(--ink-muted)" }}>
                      {new Date(rec.createdAt).toLocaleString()}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-ghost"
                        aria-label={`Delete record ${rec.id.slice(0, 8)}`}
                        onClick={() => onDeleteRecord(rec.id)}
                      >
                        <Trash2 size={15} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
