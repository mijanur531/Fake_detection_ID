import { useState } from "react";
import {
  CheckCircle2,
  Eye,
  EyeOff,
  LogIn,
  LogOut,
  Mail,
  Scale,
  ShieldCheck,
  Smartphone,
  UserCheck,
} from "lucide-react";
import {
  loginWithEmail,
  logoutSession,
  requestIndiaOtp,
  verifyIndiaOtp,
} from "../lib/auth";

export default function AuthPage({
  session,
  engineSettings,
  onLoginSuccess,
  onLogout,
  onOpenLaws,
  onOpenEngineSettings,
}) {
  const [method, setMethod] = useState("gmail"); // "gmail" | "mobile"
  const [isRegister, setIsRegister] = useState(false);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);

  const [mobile, setMobile] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [devOtp, setDevOtp] = useState(null);
  const [otp, setOtp] = useState("");

  const [consent, setConsent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  const handleEmailSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setInfo("");
    if (!consent) {
      setError("Please confirm the DPDP Act 2023 consent notice before signing in.");
      return;
    }
    setLoading(true);
    try {
      const nextSession = await loginWithEmail({
        email,
        password,
        name: fullName,
        isRegister,
        engineSettings,
      });
      onLoginSuccess(nextSession);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSendOtp = async () => {
    setError("");
    setInfo("");
    if (!consent) {
      setError("Please confirm the DPDP Act 2023 consent notice before requesting an OTP.");
      return;
    }
    setLoading(true);
    try {
      const resp = await requestIndiaOtp({ mobile, engineSettings });
      setOtpSent(true);
      setDevOtp(resp.devOtp);
      setInfo(`${resp.message} Sent to ${resp.masked}.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const nextSession = await verifyIndiaOtp({ mobile, otp, fullName, engineSettings });
      onLoginSuccess(nextSession);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleLogoutClick = async () => {
    setLoading(true);
    await logoutSession(session, engineSettings);
    setLoading(false);
    setFullName("");
    setEmail("");
    setPassword("");
    setMobile("");
    setConsent(false);
    setOtpSent(false);
    setDevOtp(null);
    setOtp("");
    setError("");
    setInfo("");
    onLogout();
  };

  if (session) {
    return (
      <section aria-labelledby="account-heading">
        <div className="page-header">
          <div>
            <h1 id="account-heading" className="page-title">Signed-In Account</h1>
            <p className="page-lead">
              Active {session.mode === "DJANGO_API" ? "Django + DRF JWT" : "Local Sandbox JWT"} session for India
              region (<code>+91 / IST</code>).
            </p>
          </div>
        </div>

        <div className="surface auth-card" style={{ maxWidth: 560 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div className="dropzone-icon" style={{ marginBottom: 0 }}>
                <UserCheck size={20} />
              </div>
              <div>
                <div style={{ fontWeight: 800, fontSize: 17 }}>{session.user?.full_name || "Auditor"}</div>
                <div className="mono" style={{ fontSize: 12.5, color: "var(--ink-secondary)" }}>
                  {session.user?.email || session.user?.mobile}
                </div>
              </div>
            </div>
            <span className="pill-mini pill-ok">
              <CheckCircle2 size={12} /> ACTIVE
            </span>
          </div>

          <hr className="divider" />

          <div className="metrics-grid">
            <div className="metric-item">
              <div className="metric-key">Role</div>
              <div className="metric-val">{session.user?.role || "AUDITOR"}</div>
            </div>
            <div className="metric-item">
              <div className="metric-key">Region / Mode</div>
              <div className="metric-val">
                IN • {session.mode === "DJANGO_API" ? "DRF API" : "Local"}
              </div>
            </div>
          </div>

          <div style={{ fontSize: 12.5, color: "var(--ink-muted)" }}>
            Signed in at <span className="mono">{new Date(session.loginAt).toLocaleString("en-IN")}</span>
          </div>

          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button
              id="logout-btn"
              type="button"
              className="btn btn-danger"
              disabled={loading}
              onClick={handleLogoutClick}
            >
              <LogOut size={15} /> Log Out
            </button>
            <button type="button" className="btn btn-secondary" onClick={onOpenLaws}>
              <Scale size={15} /> View Judicial Rules
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section aria-labelledby="login-heading">
      <div className="page-header">
        <div>
          <h1 id="login-heading" className="page-title">Sign In — India Region</h1>
          <p className="page-lead">
            Authenticate with your <strong>Gmail / Email</strong> or <strong>Indian Mobile Number (+91)</strong> using
            OTP verification. Works locally for free on Netlify or with the included Django + DRF + JWT + SQLite backend.
          </p>
        </div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={onOpenEngineSettings}>
          Mode: {engineSettings.mode === "API" ? "Django API" : "Local Sandbox"}
        </button>
      </div>

      <div className="auth-layout">
        <div className="surface auth-card">
          <div className="segmented" style={{ width: "100%" }}>
            <button
              id="auth-tab-gmail"
              type="button"
              className={`seg-btn ${method === "gmail" ? "active" : ""}`}
              style={{ flex: 1, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6 }}
              onClick={() => { setMethod("gmail"); setError(""); setInfo(""); }}
            >
              <Mail size={14} /> Gmail / Email
            </button>
            <button
              id="auth-tab-mobile"
              type="button"
              className={`seg-btn ${method === "mobile" ? "active" : ""}`}
              style={{ flex: 1, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6 }}
              onClick={() => { setMethod("mobile"); setError(""); setInfo(""); }}
            >
              <Smartphone size={14} /> +91 Mobile OTP
            </button>
          </div>

          {method === "gmail" ? (
            <form onSubmit={handleEmailSubmit} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              {isRegister && (
                <div>
                  <label className="field-label" htmlFor="auth-name">Full Name</label>
                  <input
                    id="auth-name"
                    className="input-control"
                    type="text"
                    placeholder="e.g., Arjun Sharma"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                  />
                </div>
              )}

              <div>
                <label className="field-label" htmlFor="auth-email">Gmail / Email Address</label>
                <input
                  id="auth-email"
                  className="input-control"
                  type="email"
                  required
                  placeholder="yourname@gmail.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <div>
                <label className="field-label" htmlFor="auth-password">Password</label>
                <div style={{ position: "relative" }}>
                  <input
                    id="auth-password"
                    className="input-control"
                    type={showPass ? "text" : "password"}
                    required
                    minLength={6}
                    placeholder="Minimum 6 characters"
                    style={{ paddingRight: 42 }}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    aria-label={showPass ? "Hide password" : "Show password"}
                    onClick={() => setShowPass(!showPass)}
                    style={{
                      position: "absolute",
                      right: 8,
                      top: "50%",
                      transform: "translateY(-50%)",
                      background: "none",
                      border: "none",
                      color: "var(--ink-muted)",
                      padding: 4,
                    }}
                  >
                    {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <label className="checkbox-row">
                <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
                <span>
                  I consent to processing my login identifier solely for authentication under{" "}
                  <strong>India DPDP Act, 2023</strong> and acknowledge that document checks are preliminary screening
                  only.{" "}
                  <button
                    type="button"
                    onClick={onOpenLaws}
                    style={{ background: "none", border: "none", padding: 0, color: "var(--accent)", fontWeight: 600 }}
                  >
                    Read Rules
                  </button>
                </span>
              </label>

              {error && <div className="alert alert-error" style={{ marginBottom: 0 }}>{error}</div>}

              <button id="auth-submit-btn" type="submit" className="btn btn-primary" disabled={loading}>
                <LogIn size={16} /> {loading ? "Authenticating..." : isRegister ? "Create Account" : "Sign In with Gmail"}
              </button>

              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => { setIsRegister(!isRegister); setError(""); }}
              >
                {isRegister ? "Already have an account? Sign In" : "New user? Create an account"}
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <div>
                <label className="field-label" htmlFor="auth-mobile-name">Display Name (optional)</label>
                <input
                  id="auth-mobile-name"
                  className="input-control"
                  type="text"
                  placeholder="e.g., Priya Verma"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
              </div>

              <div>
                <label className="field-label" htmlFor="auth-mobile">Indian Mobile Number</label>
                <div className="phone-group">
                  <span className="phone-prefix">IN +91</span>
                  <input
                    id="auth-mobile"
                    className="input-control mono"
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    placeholder="9876543210"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value.replace(/\D/g, "").slice(0, 10))}
                  />
                </div>
              </div>

              <label className="checkbox-row">
                <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
                <span>
                  I consent to masked mobile OTP authentication under <strong>DPDP Act, 2023</strong> (only masked
                  suffix <code>XXXXXX1234</code> is displayed in session).
                </span>
              </label>

              {info && <div className="alert alert-info" style={{ marginBottom: 0 }}>{info}</div>}
              {devOtp && (
                <div className="alert alert-warn" style={{ marginBottom: 0 }}>
                  <span>
                    <strong>Free Sandbox OTP:</strong> <code style={{ fontSize: 15, fontWeight: 700 }}>{devOtp}</code>{" "}
                    (no paid SMS gateway used in dev/Netlify mode)
                  </span>
                </div>
              )}

              {otpSent && (
                <div>
                  <label className="field-label" htmlFor="auth-otp">Enter 6-Digit OTP</label>
                  <input
                    id="auth-otp"
                    className="input-control mono"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="123456"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  />
                </div>
              )}

              {error && <div className="alert alert-error" style={{ marginBottom: 0 }}>{error}</div>}

              {!otpSent ? (
                <button
                  id="send-otp-btn"
                  type="button"
                  className="btn btn-primary"
                  disabled={loading}
                  onClick={handleSendOtp}
                >
                  <Smartphone size={16} /> {loading ? "Generating..." : "Send OTP"}
                </button>
              ) : (
                <div style={{ display: "flex", gap: 10 }}>
                  <button id="verify-otp-btn" type="submit" className="btn btn-primary" style={{ flex: 1 }} disabled={loading}>
                    Verify &amp; Sign In
                  </button>
                  <button type="button" className="btn btn-secondary" disabled={loading} onClick={handleSendOtp}>
                    Resend
                  </button>
                </div>
              )}
            </form>
          )}
        </div>

        {/* Side Info Panel */}
        <div className="surface surface-pad" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <p className="section-label">Dual-Mode Authentication Architecture</p>
          <div className="metric-item">
            <div className="metric-key">1. Local Browser Engine (Default on Netlify)</div>
            <p className="law-rule" style={{ marginTop: 4 }}>
              Zero external server cost. Generates a local JWT-format session &amp; sandbox OTP so you can test full
              Login → Verify → Audit → Logout immediately.
            </p>
          </div>
          <div className="metric-item">
            <div className="metric-key">2. Django 5 + DRF + SimpleJWT + SQLite Backend</div>
            <p className="law-rule" style={{ marginTop: 4 }}>
              Located in <code>backend/</code> inside this repo. Uses free built-in SQLite (<code>db.sqlite3</code>),
              rotating JWT tokens, bcrypt/PBKDF2 password hashing, Indian mobile regex validation (
              <code>+91 [6-9]XXXXXXXXX</code>), and PII-masked audit logging.
            </p>
          </div>
          <div className="callout">
            <ShieldCheck size={17} style={{ flexShrink: 0, marginTop: 2, color: "var(--genuine-fg)" }} />
            <span>
              <strong>India Privacy Safeguard:</strong> This app never asks for your Aadhaar number, PAN, or real ID
              image to create an account. Use only fictional <code>SPECIMEN</code> documents for demos.
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
