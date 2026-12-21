"""
Pure-Python + Pillow forensic engine (zero heavy OpenCV/PyTorch requirement!).
Runs free on SQLite local dev, Render free tier, or PythonAnywhere.
Performs EXIF transpose + metadata strip, decompression-bomb cap, magic-byte check,
fixed-scale Error Level Analysis (ELA), Laplacian blur check, HSV glare check,
and 8x8 spatial block anomaly scoring.
"""
import math
import time
from io import BytesIO
from typing import Any, Dict, List, Tuple
from PIL import Image, ImageChops, ImageFilter, ImageOps, ImageStat

MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024  # 10 MB
Image.MAX_IMAGE_PIXELS = 25_000_000
JPEG_MAGIC = b"\xff\xd8\xff"
PNG_MAGIC = b"\x89PNG\r\n\x1a\n"
WEBP_MAGIC = b"RIFF"


def validate_magic_bytes(raw_bytes: bytes) -> None:
    if len(raw_bytes) > MAX_FILE_SIZE_BYTES:
        raise ValueError("Image file size cannot exceed 10 MB.")
    ok = (
        raw_bytes.startswith(JPEG_MAGIC)
        or raw_bytes.startswith(PNG_MAGIC)
        or (raw_bytes.startswith(WEBP_MAGIC) and raw_bytes[8:12] == b"WEBP")
    )
    if not ok:
        raise ValueError("Only genuine JPEG, PNG, or WebP files are allowed.")


def _turbo_rgb(t: float) -> Tuple[int, int, int]:
    x = max(0.0, min(1.0, t))
    r = int(round(255 * max(0.0, min(1.0, 0.13572 + x * (4.61539 + x * (-42.66032 + x * (132.13108 + x * (-152.94239 + x * 59.28638))))))))
    g = int(round(255 * max(0.0, min(1.0, 0.0914 + x * (2.19419 + x * (4.84297 + x * (-14.18503 + x * (4.2773 + x * 2.82957))))))))
    b = int(round(255 * max(0.0, min(1.0, 0.10667 + x * (12.64195 + x * (-60.58205 + x * (110.36277 + x * (-89.90311 + x * 27.34825))))))))
    return r, g, b


def analyze_document_bytes(raw_bytes: bytes, ela_quality: int = 90, ela_alpha: float = 15.0) -> Tuple[Dict[str, Any], bytes, bytes]:
    """
    Returns (analysis_dict, clean_original_jpeg_bytes, turbo_heatmap_jpeg_bytes).
    All EXIF metadata (GPS, serial, camera model) is stripped after orientation fix.
    """
    start = time.perf_counter()
    validate_magic_bytes(raw_bytes)

    img = Image.open(BytesIO(raw_bytes))
    img = ImageOps.exif_transpose(img).convert("RGB")
    orig_w, orig_h = img.size

    # Re-encode clean original (no EXIF) for optional aligned_image storage
    clean_buf = BytesIO()
    img.save(clean_buf, format="JPEG", quality=94, subsampling=0)
    clean_bytes = clean_buf.getvalue()

    # Work at bounded size for fast free-tier CPU response
    scale = min(1.0, 960.0 / max(orig_w, orig_h))
    w, h = max(16, int(round(orig_w * scale))), max(16, int(round(orig_h * scale)))
    work = img.resize((w, h), Image.Resampling.LANCZOS) if scale < 1.0 else img

    # 1. Fixed-scale ELA
    recomp_buf = BytesIO()
    work.save(recomp_buf, format="JPEG", quality=ela_quality)
    recomp_buf.seek(0)
    recomp = Image.open(recomp_buf).convert("RGB")
    diff = ImageChops.difference(work, recomp)
    gray_ela = diff.convert("L").point(lambda v: min(255, int(round(v * ela_alpha))))

    # 2. Laplacian sharpness (variance of 3x3 Laplacian filter)
    gray = work.convert("L")
    lap = gray.filter(ImageFilter.Kernel((3, 3), [0, 1, 0, 1, -4, 1, 0, 1, 0], scale=1, offset=128))
    lap_var = float(ImageStat.Stat(lap).var[0])
    is_blurry = lap_var < 60.0

    # 3. HSV specular glare (S < 30, V > 240)
    hsv_small = work.resize((min(w, 320), min(h, 240))).convert("HSV")
    _get_pixels = getattr(hsv_small, "get_flattened_data", hsv_small.getdata)
    hsv_data = list(_get_pixels())
    glare_px = sum(1 for _, s, v in hsv_data if s < 30 and v > 240)
    glare_ratio = glare_px / max(1, len(hsv_data))
    glare_detected = glare_ratio > 0.05

    # 4. 8x8 Spatial ELA anomaly grid + robust MAD threshold
    grid = 8
    cw, ch = max(1, w // grid), max(1, h // grid)
    block_means: List[float] = []
    for gy in range(grid):
        for gx in range(grid):
            crop = gray_ela.crop((gx * cw, gy * ch, (gx + 1) * cw, (gy + 1) * ch))
            block_means.append(float(ImageStat.Stat(crop).mean[0]))

    sorted_blocks = sorted(block_means)
    median_block = sorted_blocks[len(sorted_blocks) // 2] or 1.0
    max_block = sorted_blocks[-1]
    p90_block = sorted_blocks[int(len(sorted_blocks) * 0.9)]
    p20_block = sorted_blocks[int(len(sorted_blocks) * 0.2)]
    devs = sorted(abs(v - median_block) for v in sorted_blocks)
    mad = devs[len(devs) // 2] or 1.0
    outlier_thresh = max(median_block * 2.0, median_block + 3.0 * mad, 14.0)
    anomalous_cells = sum(1 for v in block_means if v > outlier_thresh)

    hotspot_ratio = max_block / max(median_block, 4.0)
    block_spread = (p90_block - p20_block) / max(median_block, 4.0)

    # 5. Render Turbo Heatmap (99.5th percentile normalized for human review)
    hist = gray_ela.histogram()
    rank95 = int(w * h * 0.95)
    rank = int(w * h * 0.995)
    acc = 0
    p95 = 0
    p99 = 25
    for val, count in enumerate(hist):
        acc += count
        if p95 == 0 and acc >= rank95:
            p95 = val
        if acc >= rank:
            p99 = max(25, val)
            break

    lut = [_turbo_rgb(i / max(1, p99)) for i in range(256)]
    ela_px = getattr(gray_ela, "get_flattened_data", gray_ela.getdata)()
    heat_img = Image.new("RGB", (w, h))
    heat_img.putdata([lut[v] for v in ela_px])
    heat_buf = BytesIO()
    heat_img.save(heat_buf, format="JPEG", quality=88)

    # 6. Score & Verdict Decision via pluggable ML + Forensic Ensemble Engine
    from .ml_engine import predict_forgery_probability

    aspect = orig_w / max(1, orig_h)
    aspect_ok = 1.25 <= aspect <= 1.95
    score, model_version, signals = predict_forgery_probability(
        work,
        {
            "hotspot_ratio": hotspot_ratio,
            "block_spread": block_spread,
            "anomalous_cells": float(anomalous_cells),
            "glare_detected": 1.0 if glare_detected else 0.0,
            "is_blurry": 1.0 if is_blurry else 0.0,
            "p95_ela": float(p95),
        },
    )

    reasons: List[str] = []
    if is_blurry and glare_detected:
        verdict = "RESCAN_NEEDED"
        reasons = ["IMAGE_BLURRY", "EXCESSIVE_GLARE"]
    else:
        if is_blurry:
            reasons.append("IMAGE_BLURRY")
        if glare_detected:
            reasons.append("GLARE_DETECTED")
        if not aspect_ok:
            reasons.append("NON_STANDARD_ASPECT_RATIO")
        if anomalous_cells >= 2:
            reasons.append("LOCALIZED_ELA_CLUSTER_DETECTED")
        if hotspot_ratio > 2.6:
            reasons.append("HIGH_COMPRESSION_DISPARITY")

        if score > 0.70:
            verdict = "FORGED"
            reasons.insert(0, "HIGH_ELA_FORGERY_SCORE")
        elif score >= 0.30:
            verdict = "MANUAL_REVIEW"
            reasons.insert(0, "BORDERLINE_FORGERY_SCORE")
        elif is_blurry or glare_detected:
            verdict = "MANUAL_REVIEW"
        else:
            verdict = "GENUINE"
            reasons.insert(0, "UNIFORM_COMPRESSION_PROFILE")

    result = {
        "verdict": verdict,
        "forgery_score": score,
        "verdict_reasons": reasons,
        "model_version": model_version,
        "processing_time_ms": int((time.perf_counter() - start) * 1000),
        "quality_metrics": {
            "original_width": orig_w,
            "original_height": orig_h,
            "laplacian_variance": round(lap_var, 2),
            "is_blurry": is_blurry,
            "glare_ratio": round(glare_ratio, 4),
            "glare_detected": glare_detected,
            "document_aligned": aspect_ok,
            "hotspot_ratio": round(hotspot_ratio, 2),
            "anomalous_cells": anomalous_cells,
            "signal_contributions": signals,
        },
        "ocr_data": {
            "mrz_detected": False,
            "mrz_format": None,
            "mrz_valid": None,
            "warnings": [],
        },
    }
    return result, clean_bytes, heat_buf.getvalue()
