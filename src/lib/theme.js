/**
 * Timezone-aware Day/Night theme scheduler.
 * Automatically switches between Light (06:00–17:59) and Dark (18:00–05:59)
 * using the user's browser timezone (e.g., Asia/Kolkata in India).
 */

const THEME_PREF_KEY = "veridoc_theme_pref_v1";

export function getUserTimeZone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kolkata";
  } catch {
    return "Asia/Kolkata";
  }
}

export function getHourInTimeZone(tz, date = new Date()) {
  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: tz,
      hour: "2-digit",
      hour12: false,
    }).formatToParts(date);
    const hourStr = parts.find((p) => p.type === "hour")?.value ?? "12";
    const h = Number(hourStr);
    return h === 24 ? 0 : h;
  } catch {
    return date.getHours();
  }
}

export function formatClockInTimeZone(tz, date = new Date()) {
  try {
    return new Intl.DateTimeFormat("en-IN", {
      timeZone: tz,
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }).format(date);
  } catch {
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }
}

export function resolveThemeBySchedule(tz, date = new Date()) {
  const hour = getHourInTimeZone(tz, date);
  // Day schedule: 06:00 AM to 05:59 PM -> light; Night: 06:00 PM to 05:59 AM -> dark
  return hour >= 6 && hour < 18 ? "light" : "dark";
}

export function loadThemePreference() {
  try {
    const saved = localStorage.getItem(THEME_PREF_KEY);
    if (saved === "auto" || saved === "light" || saved === "dark") return saved;
  } catch {
    // Ignore storage issues
  }
  return "auto";
}

export function saveThemePreference(pref) {
  try {
    localStorage.setItem(THEME_PREF_KEY, pref);
  } catch {
    // Ignore storage issues
  }
}

export function applyThemeToDocument(resolvedTheme) {
  document.documentElement.setAttribute("data-theme", resolvedTheme);
  document.documentElement.style.colorScheme = resolvedTheme;
}
