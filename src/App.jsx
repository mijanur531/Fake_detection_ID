import { useState } from "react";
import { BookOpen, Clock, FileCheck2, Fingerprint, ShieldCheck } from "lucide-react";
import VerifyPage from "./pages/VerifyPage";
import MrzPage from "./pages/MrzPage";
import HistoryPage from "./pages/HistoryPage";
import MethodologyPage from "./pages/MethodologyPage";
import EngineModal from "./components/EngineModal";
import {
  addHistoryRecord,
  loadEngineSettings,
  loadHistory,
  saveEngineSettings,
  saveHistory,
} from "./lib/storage";

const NAV_ITEMS = [
  { id: "verify", label: "Verify", icon: ShieldCheck },
  { id: "mrz", label: "MRZ Check", icon: FileCheck2 },
  { id: "history", label: "History", icon: Clock },
  { id: "methodology", label: "Pipeline & Data", icon: BookOpen },
];

export default function App() {
  const [activeTab, setActiveTab] = useState("verify");
  const [history, setHistory] = useState(() => loadHistory());
  const [engineSettings, setEngineSettings] = useState(() => loadEngineSettings());
  const [showEngineModal, setShowEngineModal] = useState(false);

  const handleSaveResult = (result) => {
    setHistory(addHistoryRecord(result));
  };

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

  return (
    <div className="app-shell">
      <header className="top-nav">
        <div className="container nav-inner">
          <button
            type="button"
            className="brand-mark"
            onClick={() => setActiveTab("verify")}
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
                  onClick={() => setActiveTab(item.id)}
                >
                  <Icon size={15} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="nav-actions">
            <button
              id="engine-settings-btn"
              type="button"
              className="engine-btn"
              onClick={() => setShowEngineModal(true)}
            >
              <span className={`engine-dot ${engineSettings.mode === "API" ? "api" : ""}`} aria-hidden="true" />
              {engineSettings.mode === "API" ? "Django API" : "Local Engine"}
            </button>
          </div>
        </div>
      </header>

      <main className="main-content">
        <div className="container">
          {activeTab === "verify" && (
            <VerifyPage
              engineSettings={engineSettings}
              onSaveResult={handleSaveResult}
              onOpenEngineSettings={() => setShowEngineModal(true)}
            />
          )}
          {activeTab === "mrz" && <MrzPage />}
          {activeTab === "history" && (
            <HistoryPage
              history={history}
              onUpdateReview={handleUpdateReview}
              onDeleteRecord={handleDeleteRecord}
              onClearAll={handleClearAll}
            />
          )}
          {activeTab === "methodology" && <MethodologyPage />}
        </div>
      </main>

      <footer className="site-footer">
        <div className="container footer-inner">
          <span>
            <strong>VeriDoc Lab</strong> — Open forensic ID inspection studio built for GitHub &amp; Netlify. Specimen
            cards are fictional.
          </span>
          <div className="footer-links">
            <a href="https://github.com/Oriolrt/SIDTD_Dataset" target="_blank" rel="noreferrer">SIDTD</a>
            <a href="https://zenodo.org/records/17063366" target="_blank" rel="noreferrer">FantasyID</a>
            <a
              href="https://www.kaggle.com/datasets/divg07/casia-20-image-tampering-detection-dataset"
              target="_blank"
              rel="noreferrer"
            >
              CASIA 2.0
            </a>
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
