import { useEffect, useState } from "react";
import {
  BookOpen,
  Clock,
  FileCheck2,
  Fingerprint,
  LogIn,
  Moon,
  Scale,
  ShieldCheck,
  Sun,
  UserCheck,
} from "lucide-react";
import VerifyPage from "./pages/VerifyPage";
import MrzPage from "./pages/MrzPage";
import HistoryPage from "./pages/HistoryPage";
import MethodologyPage from "./pages/MethodologyPage";
import CompliancePage from "./pages/CompliancePage";
import AuthPage from "./pages/AuthPage";
import EngineModal from "./components/EngineModal";
import {
  addHistoryRecord,
  loadEngineSettings,
  loadHistory,
  saveEngineSettings,
  saveHistory,
} from "./lib/storage";
import { loadAuthSession } from "./lib/auth";
import {
  applyThemeToDocument,
  formatClockInTimeZone,
  getUserTimeZone,
  loadThemePreference,
  resolveThemeBySchedule,
  saveThemePreference,
} from "./lib/theme";

const NAV_ITEMS = [
  { id: "verify", label: "Verify", icon: ShieldCheck },
  { id: "mrz", label: "MRZ Check", icon: FileCheck2 },
  { id: "history", label: "History", icon: Clock },
  { id: "compliance", label: "Laws & Rules", icon: Scale },
  { id: "methodology", label: "Templates", icon: BookOpen },
];

export default function App() {
  const [activeTab, setActiveTab] = useState("verify");
  const [complianceTab, setComplianceTab] = useState("indian");
  const [history, setHistory] = useState(() => loadHistory());
  const [engineSettings, setEngineSettings] = useState(() => loadEngineSettings());
  const [showEngineModal, setShowEngineModal] = useState(false);
  const [session, setSession] = useState(() => loadAuthSession());

  const handleNavigate = (tab, subTab) => {
    if (tab === "compliance") {
      setComplianceTab(subTab || "indian");
    }
    setActiveTab(tab);
  };

  // Timezone-aware Day/Night theme scheduling (Light 06:00–17:59, Dark 18:00–05:59)
  const [themePref, setThemePref] = useState(() => loadThemePreference());
  const [timeZone] = useState(() => getUserTimeZone());
  const [now, setNow] = useState(() => new Date());

  const resolvedTheme = themePref === "auto" ? resolveThemeBySchedule(timeZone, now) : themePref;

  useEffect(() => {
    applyThemeToDocument(resolvedTheme);
  }, [resolvedTheme]);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(id);
  }, []);

  const cycleTheme = () => {
    const next = themePref === "auto" ? "light" : themePref === "light" ? "dark" : "auto";
    setThemePref(next);
    saveThemePreference(next);
  };

  const handleSaveResult = (result) => setHistory(addHistoryRecord(result));

  const handleUpdateReview = (id, decision) => {
    const next = history.map((item) => (item.id === id ? { ...item, reviewDecision: decision || null } : item));
    setHistory(next);
    saveHistory(next);
  };

  const handleDeleteRecord = (id) => {
    const next = history.filter((item) => item.id !== id);
    setHistory(next);
    saveHistory(next);
  };

  const handleClearAll = () => {
    setHistory([]);
    saveHistory([]);
  };

  const handleSaveSettings = (nextSettings) => {
    setEngineSettings(nextSettings);
    saveEngineSettings(nextSettings);
  };

  const clockLabel = formatClockInTimeZone(timeZone, now);
  const themeLabel = themePref === "auto" ? `Auto • ${resolvedTheme === "dark" ? "Night" : "Day"}` : themePref === "dark" ? "Dark" : "Light";

  return (
    <div className="app-shell">
      <header className="top-nav">
        <div className="container nav-inner">
          <button
            type="button"
            className="brand-mark"
            onClick={() => handleNavigate("verify")}
            aria-label="VeriDoc Lab Home"
          >
            <span className="brand-icon" aria-hidden="true">
              <Fingerprint size={18} />
            </span>
            <span>VeriDoc Lab</span>
            <span className="brand-sub">ID Forensics</span>
          </button>

          <nav className="nav-links" aria-label="Primary navigation">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  id={`nav-${item.id}`}
                  type="button"
                  className={`nav-tab ${activeTab === item.id ? "active" : ""}`}
                  aria-current={activeTab === item.id ? "page" : undefined}
                  onClick={() => handleNavigate(item.id)}
                >
                  <Icon size={15} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="nav-actions">
            <button
              id="theme-toggle-btn"
              type="button"
              className="theme-pill"
              title={`Theme schedule (${timeZone}: Day 06:00–18:00 Light, Night 18:00–06:00 Dark). Click to cycle Auto / Light / Dark.`}
              onClick={cycleTheme}
            >
              {resolvedTheme === "dark" ? <Moon size={13} /> : <Sun size={13} />}
              <span>{themeLabel}</span>
              <span className="tz-meta">{clockLabel}</span>
            </button>

            <button
              id="engine-settings-btn"
              type="button"
              className="engine-btn"
              onClick={() => setShowEngineModal(true)}
            >
              <span className={`engine-dot ${engineSettings.mode === "API" ? "api" : ""}`} aria-hidden="true" />
              <span className="engine-label">{engineSettings.mode === "API" ? "Django API" : "Local"}</span>
            </button>

            <button
              id="nav-auth"
              type="button"
              className="auth-chip"
              onClick={() => handleNavigate("auth")}
            >
              {session ? <UserCheck size={13} /> : <LogIn size={13} />}
              <span>{session ? session.user?.full_name?.split(" ")[0] || "Account" : "Sign In"}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="main-content">
        <div className="container">
          {activeTab === "verify" && (
            <VerifyPage
              engineSettings={engineSettings}
              sessionAccessToken={session?.accessToken || ""}
              onSaveResult={handleSaveResult}
              onOpenEngineSettings={() => setShowEngineModal(true)}
              onNavigate={handleNavigate}
              timeZone={timeZone}
              clockLabel={clockLabel}
              resolvedTheme={resolvedTheme}
              themePref={themePref}
            />
          )}
          {activeTab === "mrz" && <MrzPage onNavigate={handleNavigate} />}
          {activeTab === "history" && (
            <HistoryPage
              history={history}
              onUpdateReview={handleUpdateReview}
              onDeleteRecord={handleDeleteRecord}
              onClearAll={handleClearAll}
            />
          )}
          {activeTab === "compliance" && (
            <CompliancePage key={complianceTab} initialTab={complianceTab} onNavigate={handleNavigate} />
          )}
          {activeTab === "methodology" && <MethodologyPage onNavigate={handleNavigate} />}
          {activeTab === "auth" && (
            <AuthPage
              session={session}
              engineSettings={engineSettings}
              onLoginSuccess={(s) => setSession(s)}
              onLogout={() => setSession(null)}
              onOpenLaws={() => handleNavigate("compliance", "judicial")}
              onOpenEngineSettings={() => setShowEngineModal(true)}
            />
          )}
        </div>
      </main>

      <footer className="site-footer">
        <div className="container footer-inner">
          <span>
            <strong>VeriDoc Lab</strong> — Dual-mode (Local + Django/DRF/SQLite) forensic ID studio. Specimen cards are
            fictional. Timezone: <span className="mono">{timeZone}</span>.
          </span>
          <div className="footer-links">
            <button
              type="button"
              onClick={() => setActiveTab("compliance")}
              style={{ background: "none", border: "none", padding: 0, color: "var(--accent)", fontWeight: 600 }}
            >
              Laws &amp; Rules
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("methodology")}
              style={{ background: "none", border: "none", padding: 0, color: "var(--accent)", fontWeight: 600 }}
            >
              Templates
            </button>
            <a href="https://github.com/Oriolrt/SIDTD_Dataset" target="_blank" rel="noreferrer">SIDTD</a>
            <a href="https://zenodo.org/records/17063366" target="_blank" rel="noreferrer">FantasyID</a>
          </div>
        </div>
      </footer>

      {showEngineModal && (
        <EngineModal
          settings={engineSettings}
          onSave={handleSaveSettings}
          onClose={() => setShowEngineModal(false)}
        />
      )}
    </div>
  );
}
