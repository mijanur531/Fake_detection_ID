import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  Copy,
  ExternalLink,
  GitBranch,
  Layers,
  Scale,
} from "lucide-react";
import { PIPELINE_STAGES, REFERENCE_TEMPLATES, TARGET_METRICS } from "../data/datasets";

const FILTERS = ["All", "Kaggle", "Academic", "Commercial-Safe", "Non-Commercial"];

export default function MethodologyPage({ onNavigate }) {
  const [filter, setFilter] = useState("All");
  const [copiedId, setCopiedId] = useState(null);

  const visibleTemplates = useMemo(() => {
    if (filter === "All") return REFERENCE_TEMPLATES;
    if (filter === "Kaggle") return REFERENCE_TEMPLATES.filter((t) => t.category === "Kaggle");
    if (filter === "Academic") return REFERENCE_TEMPLATES.filter((t) => t.category === "Academic");
    if (filter === "Commercial-Safe") return REFERENCE_TEMPLATES.filter((t) => t.commercial);
    if (filter === "Non-Commercial") return REFERENCE_TEMPLATES.filter((t) => !t.commercial);
    return REFERENCE_TEMPLATES;
  }, [filter]);

  const copySnippet = async (tpl) => {
    try {
      await navigator.clipboard.writeText(tpl.snippet);
      setCopiedId(tpl.id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // Clipboard fallback unavailable
    }
  };

  return (
    <section aria-labelledby="methodology-heading">
      <div className="page-header">
        <div>
          <h1 id="methodology-heading" className="page-title">Reference Templates &amp; Pipeline Blueprint</h1>
          <p className="page-lead">
            Every dataset, benchmark, and stage referenced across the app is cataloged below by{" "}
            <strong>Template ID</strong> (<code>TPL-01</code>–<code>TPL-14</code>) with license status, commercial
            safety flags, and copyable CLI commands.
          </p>
        </div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => onNavigate?.("compliance")}>
          <Scale size={14} /> View Legal Rules
        </button>
      </div>

      {/* 5-Stage Forensic Pipeline */}
      <p className="section-label">5-Stage Forensic Pipeline Templates (TPL-PIPE-01 to 05)</p>
      <div className="pipeline-flow">
        {PIPELINE_STAGES.map((stage) => (
          <div key={stage.step} className="surface stage-card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
              <span className="stage-step">{stage.step}</span>
              <span className="mono" style={{ fontSize: 10.5, color: "var(--ink-muted)" }}>{stage.ref}</span>
            </div>
            <h2 className="stage-title">{stage.title}</h2>
            <p className="stage-desc">{stage.desc}</p>
          </div>
        ))}
      </div>

      {/* Filter Bar for Template Cards */}
      <div className="surface" style={{ padding: "14px 18px", marginBottom: 18, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 700, fontSize: 14 }}>
          <Layers size={16} color="var(--accent)" /> Dataset &amp; Benchmark Reference Templates
        </div>
        <div className="segmented" role="tablist" aria-label="Filter reference templates">
          {FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              role="tab"
              aria-selected={filter === f}
              className={`seg-btn ${filter === f ? "active" : ""}`}
              onClick={() => setFilter(f)}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {/* Template Card Grid */}
      <div className="template-grid">
        {visibleTemplates.map((tpl) => (
          <article key={tpl.id} className="surface template-card">
            <div className="template-head">
              <div>
                <span className="template-id">
                  {tpl.id} • {tpl.category} • {tpl.scale}
                </span>
                <h3 className="template-title">{tpl.name}</h3>
              </div>
              <span className={`pill-mini ${tpl.commercial ? "pill-ok" : "pill-warn"}`}>
                {tpl.license}
              </span>
            </div>

            <p className="stage-desc">{tpl.role}</p>

            {tpl.warning && (
              <div className="alert alert-error" style={{ margin: 0, padding: "8px 11px", fontSize: 12 }}>
                <AlertTriangle size={14} style={{ flexShrink: 0 }} />
                <span>{tpl.warning}</span>
              </div>
            )}

            <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: "auto", minWidth: 0 }}>
              <code
                style={{
                  flex: 1,
                  minWidth: 0,
                  padding: "7px 10px",
                  borderRadius: 6,
                  background: "var(--bg-subtle)",
                  fontSize: 11.5,
                  color: "var(--ink-primary)",
                  overflowX: "auto",
                  whiteSpace: "nowrap",
                }}
              >
                {tpl.snippet}
              </code>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                title="Copy template command"
                aria-label={`Copy command for ${tpl.id}`}
                onClick={() => copySnippet(tpl)}
              >
                {copiedId === tpl.id ? <Check size={14} /> : <Copy size={14} />}
              </button>
              <a
                href={tpl.url}
                target="_blank"
                rel="noreferrer"
                className="btn btn-primary btn-sm"
                aria-label={`Open ${tpl.name}`}
              >
                <ExternalLink size={14} />
              </a>
            </div>
          </article>
        ))}
      </div>

      <div className="two-col-info">
        <div className="surface surface-pad">
          <p className="section-label">Production Evaluation Targets</p>
          <table className="check-table">
            <thead>
              <tr>
                <th>Metric</th>
                <th>Target</th>
                <th>Notes</th>
              </tr>
            </thead>
            <tbody>
              {TARGET_METRICS.map((m) => (
                <tr key={m.metric}>
                  <td style={{ fontWeight: 600 }}>{m.metric}</td>
                  <td className="mono" style={{ fontWeight: 600, color: "var(--genuine-fg)" }}>{m.target}</td>
                  <td style={{ fontSize: 12.5, color: "var(--ink-secondary)" }}>{m.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="surface surface-pad" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 800, fontSize: 16 }}>
            <GitBranch size={18} /> Dual-Side Run Guide (Netlify + Django SQLite)
          </div>
          <pre className="code-block">{`# 1. Free Frontend (GitHub -> Netlify)
npm install && npm run build   # netlify.toml -> dist/

# 2. Free Local Backend (Django 5 + DRF + JWT + SQLite)
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
python manage.py runserver 8000`}</pre>
          <p style={{ margin: 0, fontSize: 12.5, color: "var(--ink-muted)" }}>
            Connect the live backend anytime via the <strong>Local Engine</strong> pill in the top navigation bar.
            SQLite (<code>db.sqlite3</code>) requires zero paid database hosting.
          </p>
        </div>
      </div>
    </section>
  );
}
