import { ExternalLink, GitBranch, Globe, Layers } from "lucide-react";
import { KAGGLE_DATASETS, PIPELINE_STAGES, RAW_DATASETS, TARGET_METRICS } from "../data/datasets";

export default function MethodologyPage() {
  return (
    <section aria-labelledby="methodology-heading">
      <div className="page-header">
        <div>
          <h1 id="methodology-heading" className="page-title">Pipeline, Datasets &amp; Deployment</h1>
          <p className="page-lead">
            Full reference architecture implementing <code>plan.txt</code>, <code>design.txt</code>, and{" "}
            <code>imp.txt</code>—combining verified Kaggle training mirrors, academic benchmarks, ONNX tuning targets,
            and free GitHub + Netlify deployment.
          </p>
        </div>
      </div>

      {/* 5-Stage Forensic Pipeline */}
      <p className="section-label">5-Stage Defense-in-Depth Forensic Pipeline</p>
      <div className="pipeline-flow">
        {PIPELINE_STAGES.map((stage) => (
          <div key={stage.step} className="surface stage-card">
            <span className="stage-step">{stage.step}</span>
            <h2 className="stage-title">{stage.title}</h2>
            <p className="stage-desc">{stage.desc}</p>
          </div>
        ))}
      </div>

      {/* Verified Kaggle Datasets */}
      <div className="surface" style={{ overflow: "hidden", marginBottom: 24 }}>
        <div className="filter-bar">
          <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 700 }}>
            <Layers size={16} color="var(--accent)" />
            Verified Kaggle Datasets (Direct Notebook Training)
          </div>
          <span className="mono" style={{ fontSize: 12, color: "var(--ink-muted)" }}>
            T4 ×2 / P100 GPU Ready
          </span>
        </div>
        <div className="table-wrap">
          <table className="check-table">
            <thead>
              <tr>
                <th>Dataset</th>
                <th>Scale / Content</th>
                <th>Pipeline Role</th>
                <th>Link</th>
              </tr>
            </thead>
            <tbody>
              {KAGGLE_DATASETS.map((ds) => (
                <tr key={ds.url}>
                  <td style={{ fontWeight: 600 }}>{ds.name}</td>
                  <td className="mono" style={{ fontSize: 12, color: "var(--ink-secondary)" }}>{ds.scale}</td>
                  <td style={{ fontSize: 13 }}>{ds.role}</td>
                  <td>
                    <a
                      href={ds.url}
                      target="_blank"
                      rel="noreferrer"
                      style={{ display: "inline-flex", alignItems: "center", gap: 5, fontWeight: 600, fontSize: 13 }}
                    >
                      Open <ExternalLink size={13} />
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Verified Raw Academic & SOTA Sources */}
      <div className="surface" style={{ overflow: "hidden", marginBottom: 24 }}>
        <div className="filter-bar">
          <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 700 }}>
            <Globe size={16} color="var(--accent)" />
            Raw Academic &amp; 2025/2026 Benchmark Sources
          </div>
          <span className="mono" style={{ fontSize: 12, color: "var(--ink-muted)" }}>
            GitHub • Zenodo • Hugging Face
          </span>
        </div>
        <div className="table-wrap">
          <table className="check-table">
            <thead>
              <tr>
                <th>Dataset / Repo</th>
                <th>Source</th>
                <th>Scale / Content</th>
                <th>Role</th>
                <th>Link</th>
              </tr>
            </thead>
            <tbody>
              {RAW_DATASETS.map((ds) => (
                <tr key={ds.url}>
                  <td style={{ fontWeight: 600 }}>{ds.name}</td>
                  <td style={{ fontSize: 12.5, color: "var(--ink-secondary)" }}>{ds.source}</td>
                  <td className="mono" style={{ fontSize: 12, color: "var(--ink-secondary)" }}>{ds.scale}</td>
                  <td style={{ fontSize: 13 }}>{ds.role}</td>
                  <td>
                    <a
                      href={ds.url}
                      target="_blank"
                      rel="noreferrer"
                      style={{ display: "inline-flex", alignItems: "center", gap: 5, fontWeight: 600, fontSize: 13 }}
                    >
                      Open <ExternalLink size={13} />
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="two-col-info">
        {/* Evaluation Targets */}
        <div className="surface surface-pad">
          <p className="section-label">Production Model Evaluation Targets</p>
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

        {/* GitHub + Netlify Deploy Guide */}
        <div className="surface surface-pad" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 800, fontSize: 16 }}>
            <GitBranch size={18} /> Deploy Free via GitHub + Netlify
          </div>
          <p style={{ margin: 0, fontSize: 13.5, color: "var(--ink-secondary)" }}>
            This repository ships pre-configured with <code>netlify.toml</code>, SPA redirects, security headers, and
            GitHub Actions CI. Push it to GitHub, then import on Netlify:
          </p>
          <pre className="code-block">{`# 1. Push to your GitHub repo
git init && git add .
git commit -m "Initial VeriDoc Lab release"
git remote add origin https://github.com/<you>/veridoc-lab.git
git push -u origin main

# 2. Netlify Auto-Settings (from netlify.toml)
Build command:     npm run build
Publish directory: dist
Node version:      22`}</pre>
          <p style={{ margin: 0, fontSize: 12.5, color: "var(--ink-muted)" }}>
            Optional: Host the Django 5 + Celery + ONNX backend from <code>docs/imp.txt</code> on Render, Railway, or a
            Docker VPS, then set <code>VITE_API_BASE_URL</code> in Netlify or use the <strong>Engine Settings</strong>{" "}
            button above.
          </p>
        </div>
      </div>
    </section>
  );
}
