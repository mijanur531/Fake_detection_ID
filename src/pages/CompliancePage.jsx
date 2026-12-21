import { useState } from "react";
import { AlertTriangle, Gavel, Globe, Lock, ShieldCheck } from "lucide-react";
import {
  COMPLIANCE_TABS,
  FOREIGN_RULES,
  INDIAN_RULES,
  INTERNAL_RULES,
  JUDICIAL_PENALTIES,
} from "../data/complianceRules";

const TAB_ICONS = {
  indian: ShieldCheck,
  foreign: Globe,
  internal: Lock,
  judicial: Gavel,
};

function RuleCard({ item }) {
  const pillClass =
    item.tone === "bad"
      ? "pill-bad"
      : item.tone === "warn"
      ? "pill-warn"
      : item.tone === "ok"
      ? "pill-ok"
      : "pill-neutral";

  return (
    <article className="surface law-card">
      <div className="template-head">
        <div>
          <span className="template-id">{item.code}</span>
          <h2 className="law-title">{item.title}</h2>
        </div>
        <span className={`pill-mini ${pillClass}`}>{item.badge}</span>
      </div>
      <p className="law-rule">{item.summary}</p>
      <div className="callout" style={{ padding: "9px 12px", fontSize: 12.5 }}>
        <span>
          <strong>Required Practice:</strong> {item.action}
        </span>
      </div>
    </article>
  );
}

export default function CompliancePage({ initialTab = "indian", onNavigate }) {
  const [tab, setTab] = useState(initialTab);

  const activeList =
    tab === "indian" ? INDIAN_RULES : tab === "foreign" ? FOREIGN_RULES : INTERNAL_RULES;

  return (
    <section aria-labelledby="laws-heading">
      <div className="page-header">
        <div>
          <h1 id="laws-heading" className="page-title">Document Restrictions, Laws &amp; Judicial Rules</h1>
          <p className="page-lead">
            Compliance guidance covering <strong>Indian domestic IDs</strong> (Aadhaar, PAN, Voter ID, DL, Passport),{" "}
            <strong>foreign &amp; international documents</strong> (ICAO 9303, GDPR, CCPA, DPDP Sec 16),{" "}
            <strong>internal app controls</strong>, and <strong>judicial penalties</strong> (BNS 2023 &amp; IT Act 2000).
          </p>
        </div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => onNavigate?.("methodology")}>
          Open Reference Templates
        </button>
      </div>

      <div className="alert alert-warn" role="note">
        <AlertTriangle size={18} style={{ flexShrink: 0 }} />
        <span>
          <strong>Important Legal Notice:</strong> This page is educational technical guidance, not formal legal advice.
          Visual ELA / blur / glare checks perform <strong>preliminary forensic screening only</strong> and are{" "}
          <strong>not</strong> official UIDAI, NSDL/Protean, Passport Seva, or DigiLocker government verification.
        </span>
      </div>

      <div style={{ marginBottom: 20 }}>
        <div className="segmented" role="tablist" aria-label="Compliance rule categories">
          {COMPLIANCE_TABS.map((t) => {
            const Icon = TAB_ICONS[t.id];
            return (
              <button
                key={t.id}
                id={`law-tab-${t.id}`}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                className={`seg-btn ${tab === t.id ? "active" : ""}`}
                style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "8px 14px" }}
                onClick={() => setTab(t.id)}
              >
                <Icon size={14} /> {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {tab !== "judicial" ? (
        <div className="law-grid">
          {activeList.map((item) => (
            <RuleCard key={item.code} item={item} />
          ))}
        </div>
      ) : (
        <div className="surface" style={{ overflow: "hidden" }}>
          <div className="filter-bar">
            <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 700 }}>
              <Gavel size={16} color="var(--accent)" />
              Indian Criminal, Cyber &amp; Data Protection Penalties
            </div>
            <span className="mono" style={{ fontSize: 12, color: "var(--ink-muted)" }}>
              GET /api/v1/compliance/rules/
            </span>
          </div>
          <div className="table-wrap">
            <table className="check-table">
              <thead>
                <tr>
                  <th>Statute &amp; Section</th>
                  <th>Offence / Scope</th>
                  <th>Statutory Penalty Ceiling</th>
                </tr>
              </thead>
              <tbody>
                {JUDICIAL_PENALTIES.map((row) => (
                  <tr key={row.law}>
                    <td style={{ fontWeight: 700 }}>{row.law}</td>
                    <td style={{ fontSize: 13 }}>{row.offence}</td>
                    <td className="mono" style={{ fontSize: 12.5, color: "var(--forged-fg)", fontWeight: 600 }}>
                      {row.penalty}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="callout">
        <ShieldCheck size={17} style={{ flexShrink: 0, marginTop: 2, color: "var(--genuine-fg)" }} />
        <span>
          <strong>Safe Demo Rule:</strong> Always test with fictional <code>SPECIMEN</code> cards (like{" "}
          <em>Republic of Veridia</em> on the Verify tab). Never upload, alter, store, or redistribute unmasked real
          government IDs in public demos or unknown Kaggle datasets.
        </span>
      </div>
    </section>
  );
}
