/**
 * VeriDoc Lab — Real Client-Side Forensic Analysis Engine
 * Runs 100% locally in the browser using HTML5 Canvas & typed arrays.
 * Uploaded document bytes NEVER leave the user's device in Local Engine mode.
 *
 * Implements the exact mathematical concepts from docs/plan.txt & docs/imp.txt:
 *  - Fixed-scale Error Level Analysis (ELA) at native analysis scale (no pre-resize distortion)
 *  - Turbo colormap visualization (percentile-scaled for human auditors)
 *  - Laplacian 3x3 variance blur gate
 *  - RGB -> HSV specular glare detection (S < 30, V > 240)
 *  - Sobel edge density & ISO/IEC ID-1 / TD3 aspect-ratio framing check
 *  - 8x8 spatial ELA / residual anomaly grid (detects localized splicing)
 */

const ANALYSIS_MAX_DIM = 960;

/** Google Turbo colormap approximation (t in [0, 1]) -> [r, g, b] */
function turboColor(t) {
  const x = Math.max(0, Math.min(1, t));
  const r = Math.round(
    255 * Math.max(0, Math.min(1, 0.13572 + x * (4.61539 + x * (-42.66032 + x * (132.13108 + x * (-152.94239 + x * 59.28638))))))
  );
  const g = Math.round(
    255 * Math.max(0, Math.min(1, 0.0914 + x * (2.19419 + x * (4.84297 + x * (-14.18503 + x * (4.2773 + x * 2.82957))))))
  );
  const b = Math.round(
    255 * Math.max(0, Math.min(1, 0.10667 + x * (12.64195 + x * (-60.58205 + x * (110.36277 + x * (-89.90311 + x * 27.34825))))))
  );
  return [r, g, b];
}

function loadImageElement(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not decode image file. Please try a standard JPEG or PNG."));
    img.src = src;
  });
}

function canvasToBlob(canvas, type, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Canvas re-compression failed."))),
      type,
      quality
    );
  });
}

/**
 * Run complete forensic analysis on an image URL or File object URL.
 * @param {string} imageSrc - Object URL or same-origin sample path
 * @param {object} options
 * @param {number} [options.elaQuality=90] - JPEG re-encoding quality (50-98)
 * @param {number} [options.elaAlpha=15] - Fixed ELA amplification factor
 * @param {string} [options.documentType="NATIONAL_ID"]
 */
export async function runLocalForensicAnalysis(imageSrc, options = {}) {
  const start = performance.now();
  const elaQuality = options.elaQuality ?? 90;
  const elaAlpha = options.elaAlpha ?? 15;
  const documentType = options.documentType ?? "NATIONAL_ID";

  const img = await loadImageElement(imageSrc);
  const origW = img.naturalWidth;
  const origH = img.naturalHeight;

  // Scale only if excessively large to keep browser responsive while preserving ratios
  const scale = Math.min(1, ANALYSIS_MAX_DIM / Math.max(origW, origH));
  const w = Math.max(16, Math.round(origW * scale));
  const h = Math.max(16, Math.round(origH * scale));

  // 1. Draw original image
  const origCanvas = document.createElement("canvas");
  origCanvas.width = w;
  origCanvas.height = h;
  const origCtx = origCanvas.getContext("2d", { willReadFrequently: true });
  origCtx.drawImage(img, 0, 0, w, h);
  const origData = origCtx.getImageData(0, 0, w, h).data;

  // 2. Re-compress to JPEG for Error Level Analysis (ELA)
  const recompBlob = await canvasToBlob(origCanvas, "image/jpeg", elaQuality / 100);
  const recompUrl = URL.createObjectURL(recompBlob);
  let recompData;
  try {
    const recompImg = await loadImageElement(recompUrl);
    const recompCanvas = document.createElement("canvas");
    recompCanvas.width = w;
    recompCanvas.height = h;
    const recompCtx = recompCanvas.getContext("2d", { willReadFrequently: true });
    recompCtx.drawImage(recompImg, 0, 0, w, h);
    recompData = recompCtx.getImageData(0, 0, w, h).data;
  } finally {
    URL.revokeObjectURL(recompUrl);
  }

  // 3. Grayscale + Glare (HSV) + Fixed-Scale ELA differences
  const n = w * h;
  const gray = new Float32Array(n);
  const elaMag = new Float32Array(n);
  let glarePixels = 0;
  let elaSum = 0;
  let elaSqSum = 0;
  const hist = new Uint32Array(256);

  for (let i = 0; i < n; i++) {
    const p = i * 4;
    const r = origData[p];
    const g = origData[p + 1];
    const b = origData[p + 2];

    gray[i] = 0.299 * r + 0.587 * g + 0.114 * b;

    // HSV specular glare: S < 30/255 && V > 240/255
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const sat = maxC === 0 ? 0 : ((maxC - minC) / maxC) * 255;
    if (sat < 30 && maxC > 240) glarePixels++;

    // Fixed-scale ELA pixel difference
    const dr = Math.abs(r - recompData[p]);
    const dg = Math.abs(g - recompData[p + 1]);
    const db = Math.abs(b - recompData[p + 2]);
    const mag = ((dr + dg + db) / 3) * elaAlpha;
    const clamped = mag > 255 ? 255 : mag;
    elaMag[i] = clamped;
    elaSum += clamped;
    elaSqSum += clamped * clamped;
    hist[Math.min(255, Math.round(clamped))]++;
  }

  // Percentile 99.5 for stable visual heatmap normalization (never explodes on clean PNG)
  const targetRank = Math.floor(n * 0.995);
  let accum = 0;
  let p99 = 25;
  for (let b = 0; b < 256; b++) {
    accum += hist[b];
    if (accum >= targetRank) {
      p99 = Math.max(25, b);
      break;
    }
  }

  // 4. Render Turbo Heatmap Canvas & Raw Grayscale ELA Canvas
  const heatCanvas = document.createElement("canvas");
  heatCanvas.width = w;
  heatCanvas.height = h;
  const heatCtx = heatCanvas.getContext("2d");
  const heatImg = heatCtx.createImageData(w, h);
  const heatPx = heatImg.data;

  for (let i = 0; i < n; i++) {
    const t = elaMag[i] / p99;
    const [cr, cg, cb] = turboColor(t);
    const p = i * 4;
    heatPx[p] = cr;
    heatPx[p + 1] = cg;
    heatPx[p + 2] = cb;
    heatPx[p + 3] = 255;
  }
  heatCtx.putImageData(heatImg, 0, 0);

  // 5. Laplacian 3x3 Blur Detection & Sobel Edge Density
  let lapSum = 0;
  let lapSqSum = 0;
  let lapCount = 0;
  let edgeCount = 0;

  for (let y = 1; y < h - 1; y++) {
    const row = y * w;
    for (let x = 1; x < w - 1; x++) {
      const idx = row + x;
      const c = gray[idx];
      // Laplacian kernel: [0, 1, 0; 1, -4, 1; 0, 1, 0]
      const lap = gray[idx - w] + gray[idx + w] + gray[idx - 1] + gray[idx + 1] - 4 * c;
      lapSum += lap;
      lapSqSum += lap * lap;
      lapCount++;

      // Fast Sobel magnitude check
      const gx = -gray[idx - w - 1] + gray[idx - w + 1] - 2 * gray[idx - 1] + 2 * gray[idx + 1] - gray[idx + w - 1] + gray[idx + w + 1];
      const gy = -gray[idx - w - 1] - 2 * gray[idx - w] - gray[idx - w + 1] + gray[idx + w - 1] + 2 * gray[idx + w] + gray[idx + w + 1];
      if (gx * gx + gy * gy > 110 * 110) edgeCount++;
    }
  }
  const lapMean = lapSum / Math.max(1, lapCount);
  const laplacianVariance = lapSqSum / Math.max(1, lapCount) - lapMean * lapMean;
  const edgeDensity = edgeCount / Math.max(1, lapCount);

  // 6. Spatial 8x8 Block Anomaly Analysis (Detects localized tampering patches!)
  const GRID = 8;
  const cellW = Math.floor(w / GRID);
  const cellH = Math.floor(h / GRID);
  const blockMeans = [];
  for (let gy = 0; gy < GRID; gy++) {
    for (let gx = 0; gx < GRID; gx++) {
      let s = 0;
      let cnt = 0;
      for (let y = gy * cellH; y < (gy + 1) * cellH; y++) {
        const row = y * w;
        for (let x = gx * cellW; x < (gx + 1) * cellW; x++) {
          s += elaMag[row + x];
          cnt++;
        }
      }
      blockMeans.push(s / Math.max(1, cnt));
    }
  }

  const sortedBlocks = [...blockMeans].sort((a, b) => a - b);
  const medianBlock = sortedBlocks[Math.floor(sortedBlocks.length / 2)] || 1;
  const globalElaMean = elaSum / n;
  const globalElaStd = Math.sqrt(Math.max(0, elaSqSum / n - globalElaMean * globalElaMean));
  const maxBlock = sortedBlocks[sortedBlocks.length - 1] || 0;
  const p90Block = sortedBlocks[Math.floor(sortedBlocks.length * 0.9)] || medianBlock;
  // Ratio of strongest anomalous patches vs typical card background
  const hotspotRatio = maxBlock / Math.max(medianBlock, 4.0);
  const blockSpread = (p90Block - sortedBlocks[Math.floor(sortedBlocks.length * 0.2)]) / Math.max(medianBlock, 4.0);

  // Render 8x8 Grid Overlay Canvas (highlights localized anomalous cells!)
  const gridCanvas = document.createElement("canvas");
  gridCanvas.width = w;
  gridCanvas.height = h;
  const gridCtx = gridCanvas.getContext("2d");
  gridCtx.drawImage(origCanvas, 0, 0);
  // Robust median-based outlier threshold (avoids masking multi-cell splices)
  const deviations = sortedBlocks.map((v) => Math.abs(v - medianBlock)).sort((a, b) => a - b);
  const mad = deviations[Math.floor(deviations.length / 2)] || 1;
  const outlierThreshold = Math.max(medianBlock * 2.0, medianBlock + 3.0 * mad, 14);
  let anomalousCells = 0;

  for (let gy = 0; gy < GRID; gy++) {
    for (let gx = 0; gx < GRID; gx++) {
      const val = blockMeans[gy * GRID + gx];
      const isHot = val > outlierThreshold;
      if (isHot) {
        anomalousCells++;
        gridCtx.fillStyle = "rgba(214, 48, 49, 0.34)";
        gridCtx.fillRect(gx * cellW, gy * cellH, cellW, cellH);
        gridCtx.strokeStyle = "rgba(255, 255, 255, 0.92)";
        gridCtx.lineWidth = 1.5;
        gridCtx.strokeRect(gx * cellW + 0.75, gy * cellH + 0.75, cellW - 1.5, cellH - 1.5);
      } else {
        gridCtx.strokeStyle = "rgba(255, 255, 255, 0.24)";
        gridCtx.lineWidth = 1;
        gridCtx.strokeRect(gx * cellW, gy * cellH, cellW, cellH);
      }
      const label = val.toFixed(0);
      gridCtx.font = "600 11px 'JetBrains Mono', monospace";
      const tw = gridCtx.measureText(label).width;
      const bx = gx * cellW + 5;
      const by = gy * cellH + 5;
      gridCtx.fillStyle = isHot ? "rgba(185, 28, 28, 0.88)" : "rgba(15, 23, 42, 0.72)";
      gridCtx.beginPath();
      gridCtx.roundRect(bx, by, tw + 8, 16, 4);
      gridCtx.fill();
      gridCtx.fillStyle = "#ffffff";
      gridCtx.fillText(label, bx + 4, by + 12);
    }
  }

  // 7. Aspect-ratio alignment & Quality Flags
  const aspect = origW / Math.max(1, origH);
  const aspectOk = aspect >= 1.25 && aspect <= 1.95;
  const glareRatio = glarePixels / n;
  const isBlurry = laplacianVariance < 100.0;
  const glareDetected = glareRatio > 0.05;

  // 8. Transparent Heuristic Anomaly Score [0.0, 1.0]
  // Note: Local Engine provides forensic signal scoring (ONNX CNN runs in API Mode).
  const hotspotComponent = Math.min(1, Math.max(0, (hotspotRatio - 1.75) / 2.2)) * 0.56;
  const spreadComponent = Math.min(1, Math.max(0, (blockSpread - 0.6) / 1.5)) * 0.22;
  const cellComponent = Math.min(1, anomalousCells / 6) * 0.14;
  const qualityPenalty = (glareDetected ? 0.06 : 0) + (isBlurry ? 0.04 : 0);
  const score = Math.max(0.02, Math.min(0.98, Number((hotspotComponent + spreadComponent + cellComponent + qualityPenalty).toFixed(4))));

  // 9. Decision Engine (mirrors backend/ml_engine/decision_engine.py)
  const reasons = [];
  let verdict = "GENUINE";

  if (isBlurry && glareDetected) {
    verdict = "RESCAN_NEEDED";
    reasons.push("IMAGE_BLURRY", "EXCESSIVE_GLARE");
  } else {
    if (isBlurry) reasons.push("IMAGE_BLURRY");
    if (glareDetected) reasons.push("GLARE_DETECTED");
    if (!aspectOk) reasons.push("NON_STANDARD_ASPECT_RATIO");
    if (anomalousCells >= 2) reasons.push("LOCALIZED_ELA_CLUSTER_DETECTED");
    if (hotspotRatio > 2.6) reasons.push("HIGH_COMPRESSION_DISPARITY");

    if (score > 0.70) {
      verdict = "FORGED";
      reasons.unshift("HIGH_ELA_FORGERY_SCORE");
    } else if (score >= 0.30) {
      verdict = "MANUAL_REVIEW";
      reasons.unshift("BORDERLINE_FORGERY_SCORE");
    } else if (isBlurry || glareDetected) {
      verdict = "MANUAL_REVIEW";
    } else {
      verdict = "GENUINE";
      reasons.unshift("UNIFORM_COMPRESSION_PROFILE");
    }
  }

  return {
    id: crypto.randomUUID ? crypto.randomUUID() : `local-${Date.now()}`,
    engineMode: "LOCAL_CANVAS",
    modelVersion: `client_ela_v1_q${elaQuality}`,
    documentType,
    status: "COMPLETED",
    verdict,
    forgeryScore: score,
    verdictReasons: reasons,
    processingTimeMs: Math.round(performance.now() - start),
    originalUrl: origCanvas.toDataURL("image/jpeg", 0.94),
    heatmapUrl: heatCanvas.toDataURL("image/jpeg", 0.90),
    gridUrl: gridCanvas.toDataURL("image/jpeg", 0.90),
    elaQuality,
    elaAlpha,
    qualityMetrics: {
      originalWidth: origW,
      originalHeight: origH,
      aspectRatio: Number(aspect.toFixed(2)),
      laplacianVariance: Number(laplacianVariance.toFixed(1)),
      isBlurry,
      glareRatio: Number(glareRatio.toFixed(4)),
      glareDetected,
      edgeDensity: Number(edgeDensity.toFixed(4)),
      documentAligned: aspectOk,
    },
    forensicStats: {
      globalElaMean: Number(globalElaMean.toFixed(2)),
      globalElaStd: Number(globalElaStd.toFixed(2)),
      medianBlockEla: Number(medianBlock.toFixed(2)),
      maxBlockEla: Number(maxBlock.toFixed(2)),
      hotspotRatio: Number(hotspotRatio.toFixed(2)),
      anomalousCells,
      p99Norm: p99,
    },
    createdAt: new Date().toISOString(),
  };
}

export const REASON_LABELS = {
  HIGH_ELA_FORGERY_SCORE: "Strong localized compression / ELA anomaly exceeds auto-reject threshold (0.70)",
  BORDERLINE_FORGERY_SCORE: "Moderate anomaly signals require human-in-the-loop auditor review (0.30–0.70)",
  UNIFORM_COMPRESSION_PROFILE: "Uniform JPEG error-level distribution across card surface",
  LOCALIZED_ELA_CLUSTER_DETECTED: "Multiple 8×8 regions deviate sharply from background median ELA",
  HIGH_COMPRESSION_DISPARITY: "Peak patch ELA exceeds 2.6× median card compression level",
  IMAGE_BLURRY: "Laplacian variance below sharpness threshold (< 100.0)",
  GLARE_DETECTED: "Specular glare covers > 5% of document surface",
  EXCESSIVE_GLARE: "Combined blur and glare make document unreadable — request rescan",
  NON_STANDARD_ASPECT_RATIO: "Aspect ratio differs from ISO ID-1 (1.59) or Passport (1.42) crop",
  MRZ_CHECKSUM_MISMATCH: "ICAO Doc 9303 MRZ check digit verification failed",
  DATE_LOGIC_ERROR: "Chronological date inconsistency detected (DOB vs. Expiry)",
};
