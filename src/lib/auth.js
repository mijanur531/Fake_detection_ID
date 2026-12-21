/**
 * Dual-mode Authentication (India Region: Gmail OR +91 Mobile OTP).
 *  - Mode 1 (LOCAL): Free zero-backend session on Netlify / GitHub Pages
 *    using localStorage with simulated sandbox OTP (clearly labeled).
 *  - Mode 2 (API): Connects to Django 5 + DRF + SimpleJWT + SQLite backend
 *    (/api/v1/auth/login/, /register/, /otp/request/, /otp/verify/, /logout/).
 */

const SESSION_KEY = "veridoc_auth_session_v1";
const USERS_KEY = "veridoc_local_users_v1";

export const INDIAN_MOBILE_RE = /^[6-9]\d{9}$/;
export const EMAIL_RE = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

export function normalizeIndianMobile(input) {
  const digits = (input || "").replace(/\D/g, "");
  if (digits.startsWith("91") && digits.length === 12) return digits.slice(2);
  return digits;
}

export function maskMobile(digits) {
  if (!digits || digits.length < 4) return "+91-XXXX";
  return `+91-XXXXXX${digits.slice(-4)}`;
}

export function loadAuthSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveAuthSession(session) {
  try {
    if (session) {
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    } else {
      localStorage.removeItem(SESSION_KEY);
    }
  } catch {
    // Ignore storage issues
  }
}

function loadLocalUsers() {
  try {
    return JSON.parse(localStorage.getItem(USERS_KEY) || "[]");
  } catch {
    return [];
  }
}

function saveLocalUsers(users) {
  try {
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
  } catch {
    // Ignore
  }
}

function makeSandboxToken(userId, method) {
  const header = btoa(JSON.stringify({ alg: "HS256", typ: "JWT" })).replace(/=+$/, "");
  const payload = btoa(
    JSON.stringify({
      sub: userId,
      method,
      region: "IN",
      mode: "LOCAL_SANDBOX",
      exp: Math.floor(Date.now() / 1000) + 86400,
    })
  ).replace(/=+$/, "");
  return `${header}.${payload}.local-demo-sig`;
}

export async function loginWithEmail({ email, password, name, isRegister, engineSettings }) {
  const cleanEmail = (email || "").trim().toLowerCase();
  if (!EMAIL_RE.test(cleanEmail)) {
    throw new Error("Enter a valid Gmail or email address (e.g., name@gmail.com).");
  }
  if (!password || password.length < 6) {
    throw new Error("Password must be at least 6 characters.");
  }

  if (engineSettings.mode === "API" && engineSettings.apiBaseUrl) {
    const base = engineSettings.apiBaseUrl.replace(/\/+$/, "");
    const endpoint = isRegister ? "/auth/register/" : "/auth/login/";
    let res;
    try {
      res = await fetch(`${base}${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: cleanEmail,
          password,
          full_name: name || "",
        }),
      });
    } catch {
      throw new Error(
        `Cannot reach backend at ${base}. In Preview use /api/v1, locally run Django on :8000, or switch to Local Browser Engine.`
      );
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.detail || data.error || `Authentication failed (${res.status}).`);
    }
    const session = {
      mode: "DJANGO_API",
      accessToken: data.access,
      refreshToken: data.refresh,
      user: data.user || { email: cleanEmail, full_name: name || cleanEmail.split("@")[0], role: "AUDITOR" },
      loginAt: new Date().toISOString(),
    };
    saveAuthSession(session);
    return session;
  }

  // Local free Netlify sandbox mode
  const users = loadLocalUsers();
  let user = users.find((u) => u.email === cleanEmail);
  if (isRegister) {
    if (user) throw new Error("An account with this email already exists locally. Switch to Sign In.");
    user = {
      id: `usr-${Date.now()}`,
      email: cleanEmail,
      full_name: (name || "").trim() || cleanEmail.split("@")[0],
      mobile: null,
      passwordHash: btoa(password), // Demo sandbox only (never real prod hashing!)
      role: "AUDITOR",
      region: "IN",
    };
    users.push(user);
    saveLocalUsers(users);
  } else if (!user) {
    // Smooth onboarding for local sandbox testers: auto-create demo user on sign-in notice
    user = {
      id: `usr-${Date.now()}`,
      email: cleanEmail,
      full_name: cleanEmail.split("@")[0],
      mobile: null,
      passwordHash: btoa(password),
      role: "AUDITOR",
      region: "IN",
    };
    users.push(user);
    saveLocalUsers(users);
  } else if (user.passwordHash !== btoa(password)) {
    throw new Error("Incorrect password for this local demo account.");
  }

  const session = {
    mode: "LOCAL",
    accessToken: makeSandboxToken(user.id, "gmail"),
    refreshToken: null,
    user: { id: user.id, email: user.email, full_name: user.full_name, role: user.role, region: "IN" },
    loginAt: new Date().toISOString(),
  };
  saveAuthSession(session);
  return session;
}

export async function requestIndiaOtp({ mobile, engineSettings }) {
  const clean = normalizeIndianMobile(mobile);
  if (!INDIAN_MOBILE_RE.test(clean)) {
    throw new Error("Enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.");
  }

  if (engineSettings.mode === "API" && engineSettings.apiBaseUrl) {
    const base = engineSettings.apiBaseUrl.replace(/\/+$/, "");
    let res;
    try {
      res = await fetch(`${base}/auth/otp/request/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mobile: `+91${clean}` }),
      });
    } catch {
      throw new Error(
        `Cannot reach backend at ${base}. In Preview use /api/v1, locally run Django on :8000, or switch to Local Browser Engine.`
      );
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.detail || `OTP request failed (${res.status}).`);
    }
    return {
      mobile: clean,
      masked: maskMobile(clean),
      devOtp: data.dev_otp || null,
      message: data.message || "OTP sent (sandbox mode).",
    };
  }

  // Generate 6-digit sandbox OTP locally (no paid SMS gateway required)
  const otp = String(Math.floor(100000 + Math.random() * 900000));
  sessionStorage.setItem(`veridoc_otp_${clean}`, JSON.stringify({ otp, exp: Date.now() + 300000 }));
  return {
    mobile: clean,
    masked: maskMobile(clean),
    devOtp: otp,
    message: "Sandbox OTP generated locally (free mode — no SMS cost).",
  };
}

export async function verifyIndiaOtp({ mobile, otp, fullName, engineSettings }) {
  const clean = normalizeIndianMobile(mobile);
  const cleanOtp = (otp || "").trim();
  if (!INDIAN_MOBILE_RE.test(clean)) {
    throw new Error("Invalid Indian mobile number.");
  }
  if (!/^\d{6}$/.test(cleanOtp)) {
    throw new Error("Enter the 6-digit OTP code.");
  }

  if (engineSettings.mode === "API" && engineSettings.apiBaseUrl) {
    const base = engineSettings.apiBaseUrl.replace(/\/+$/, "");
    const res = await fetch(`${base}/auth/otp/verify/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mobile: `+91${clean}`, otp: cleanOtp, full_name: fullName || "" }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.detail || `OTP verification failed (${res.status}).`);
    }
    const session = {
      mode: "DJANGO_API",
      accessToken: data.access,
      refreshToken: data.refresh,
      user: data.user,
      loginAt: new Date().toISOString(),
    };
    saveAuthSession(session);
    return session;
  }

  const storedRaw = sessionStorage.getItem(`veridoc_otp_${clean}`);
  if (!storedRaw) throw new Error("OTP expired or not requested. Click 'Send OTP' again.");
  const stored = JSON.parse(storedRaw);
  if (Date.now() > stored.exp) {
    sessionStorage.removeItem(`veridoc_otp_${clean}`);
    throw new Error("OTP expired after 5 minutes. Please request a new code.");
  }
  if (stored.otp !== cleanOtp) {
    throw new Error("Incorrect OTP code. Check the sandbox OTP banner above.");
  }
  sessionStorage.removeItem(`veridoc_otp_${clean}`);

  const session = {
    mode: "LOCAL",
    accessToken: makeSandboxToken(`mob-${clean.slice(-4)}`, "mobile_otp"),
    refreshToken: null,
    user: {
      id: `mob-${clean.slice(-4)}`,
      mobile: maskMobile(clean),
      email: null,
      full_name: (fullName || "").trim() || `User ${clean.slice(-4)}`,
      role: "AUDITOR",
      region: "IN",
    },
    loginAt: new Date().toISOString(),
  };
  saveAuthSession(session);
  return session;
}

export async function logoutSession(session, engineSettings) {
  if (session?.mode === "DJANGO_API" && session.refreshToken && engineSettings.apiBaseUrl) {
    const base = engineSettings.apiBaseUrl.replace(/\/+$/, "");
    await fetch(`${base}/auth/logout/`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session.accessToken || ""}`,
      },
      body: JSON.stringify({ refresh: session.refreshToken }),
    }).catch(() => {});
  }
  saveAuthSession(null);
}
