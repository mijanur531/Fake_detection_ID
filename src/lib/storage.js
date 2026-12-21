/**
 * Safe localStorage helpers for audit history metadata & optional API settings.
 * Privacy rule: raw uploaded ID image data URLs are NOT persisted in localStorage.
 */

const HISTORY_KEY = "veridoc_audit_history_v1";
const SETTINGS_KEY = "veridoc_engine_settings_v1";

export function loadHistory() {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveHistory(items) {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(items.slice(0, 100)));
  } catch {
    // Ignore quota errors gracefully
  }
}

export function addHistoryRecord(result) {
  const entry = {
    id: result.id,
    documentType: result.documentType,
    engineMode: result.engineMode,
    modelVersion: result.modelVersion,
    verdict: result.verdict,
    forgeryScore: result.forgeryScore,
    verdictReasons: result.verdictReasons,
    processingTimeMs: result.processingTimeMs,
    qualityMetrics: result.qualityMetrics,
    forensicStats: result.forensicStats || null,
    ocrData: result.ocrData || null,
    reviewDecision: result.reviewDecision || null,
    reviewNotes: result.reviewNotes || "",
    createdAt: result.createdAt || new Date().toISOString(),
  };
  const next = [entry, ...loadHistory().filter((i) => i.id !== entry.id)];
  saveHistory(next);
  return next;
}

export function loadEngineSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) return JSON.parse(raw);
    const metaApi =
      typeof document !== "undefined"
        ? document.querySelector('meta[name="veridoc-api-base"]')?.getAttribute("content")
        : "";
    const defaultBase = import.meta.env.VITE_API_BASE_URL || metaApi || "";
    return {
      mode: defaultBase ? "API" : "LOCAL",
      apiBaseUrl: defaultBase,
      accessToken: "",
    };
  } catch {
    return { mode: "LOCAL", apiBaseUrl: "", accessToken: "" };
  }
}

export function saveEngineSettings(settings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage restriction
  }
}

/**
 * Upload to live Django 5 / DRF API and poll status with backoff & 30s timeout.
 */
export async function runRemoteApiVerification({ file, documentType, elaQuality = 90, apiBaseUrl, accessToken, onStatus }) {
  const base = apiBaseUrl.replace(/\/+$/, "");
  const headers = accessToken ? { Authorization: `Bearer ${accessToken}` } : {};

  const formData = new FormData();
  formData.append("original_image", file);
  formData.append("document_type", documentType);
  formData.append("ela_quality", String(elaQuality));

  onStatus?.("UPLOADING");
  let uploadRes;
  try {
    uploadRes = await fetch(`${base}/verify/upload/`, {
      method: "POST",
      headers,
      body: formData,
    });
  } catch {
    throw new Error(
      `Cannot reach backend at ${base}. In Preview use /api/v1, locally run Django on :8000, or switch to Local Browser Engine.`
    );
  }
  if (!uploadRes.ok) {
    const text = await uploadRes.text().catch(() => "");
    throw new Error(`API upload failed (${uploadRes.status}). ${text.slice(0, 140)}`);
  }
  const { id } = await uploadRes.json();
  onStatus?.("PENDING");

  const startedAt = Date.now();
  while (Date.now() - startedAt < 30000) {
    const delay = Date.now() - startedAt > 10000 ? 2500 : 1500;
    await new Promise((r) => setTimeout(r, delay));

    const statusRes = await fetch(`${base}/verify/status/${id}/`, { headers });
    if (!statusRes.ok) {
      throw new Error(`Status check failed (${statusRes.status}).`);
    }
    const data = await statusRes.json();
    onStatus?.(data.status);

    if (data.status === "FAILED") {
      throw new Error(data.error_message || "Remote pipeline reported failure.");
    }
    if (data.status === "COMPLETED") {
      return {
        id: data.id,
        engineMode: "DJANGO_API",
        modelVersion: data.model_version || "effnet_b4_onnx",
        documentType: data.document_type || documentType,
        status: "COMPLETED",
        verdict: data.verdict,
        forgeryScore: data.forgery_score,
        verdictReasons: data.verdict_reasons || [],
        processingTimeMs: data.processing_time_ms,
        originalUrl: data.aligned_image_url,
        heatmapUrl: data.ela_heatmap_url,
        gridUrl: null,
        qualityMetrics: {
          originalWidth: data.quality_metrics?.original_width ?? 0,
          originalHeight: data.quality_metrics?.original_height ?? 0,
          laplacianVariance: data.quality_metrics?.laplacian_variance ?? 0,
          isBlurry: Boolean(data.quality_metrics?.is_blurry),
          glareRatio: data.quality_metrics?.glare_ratio ?? 0,
          glareDetected: Boolean(data.quality_metrics?.glare_detected),
          documentAligned: Boolean(data.quality_metrics?.document_aligned),
        },
        forensicStats:
          data.quality_metrics?.hotspot_ratio != null
            ? {
                hotspotRatio: data.quality_metrics.hotspot_ratio,
                anomalousCells: data.quality_metrics.anomalous_cells ?? 0,
              }
            : null,
        signalContributions: data.quality_metrics?.signal_contributions || null,
        reviewDecision: data.review_decision || null,
        reviewNotes: data.review_notes || "",
        ocrData: data.ocr_data || null,
        createdAt: data.created_at || new Date().toISOString(),
      };
    }
  }
  throw new Error("Remote verification timed out after 30 seconds.");
}

export async function submitRemoteReview({ id, reviewDecision, reviewNotes = "", apiBaseUrl, accessToken }) {
  const base = apiBaseUrl.replace(/\/+$/, "");
  const headers = {
    "Content-Type": "application/json",
    ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
  };
  const res = await fetch(`${base}/verify/status/${id}/review/`, {
    method: "PATCH",
    headers,
    body: JSON.stringify({ review_decision: reviewDecision, review_notes: reviewNotes }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.detail || `Failed to save manual review (${res.status}).`);
  }
  return res.json();
}
