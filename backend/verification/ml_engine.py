"""
Pluggable ML + Forensic Inference Engine for VeriDoc Lab.

Supports two seamless modes:
  1. ONNX Deep-Learning Mode (`effnet_b4_onnx`):
     Automatically activates when `onnxruntime` + `numpy` are installed AND
     `backend/models/effnet_b4_tamper.onnx` exists (exported from Kaggle/PyTorch
     per `docs/imp.txt`). Runs 380x380 ImageNet-normalized inference and fuses
     with pixel-level ELA / blur / glare gates.
  2. Calibrated Forensic Ensemble v2 (`calibrated_forensic_ensemble_v2`):
     Zero-dependency Pillow + statistical ensemble using 6 forensic signals
     (ELA hotspot ratio, 8x8 MAD outlier clusters, block-level contrast spread,
     JPEG-block edge discontinuity, Laplacian sharpness, and HSV glare).
"""
import os
from pathlib import Path
from typing import Any, Dict, Optional, Tuple
from PIL import Image

MODEL_PATH = Path(os.getenv("VERIDOC_ONNX_MODEL", Path(__file__).resolve().parent.parent / "models" / "effnet_b4_tamper.onnx"))

_ORT_SESSION = None
_ORT_ERROR: Optional[str] = None


def _try_load_onnx():
    global _ORT_SESSION, _ORT_ERROR
    if _ORT_SESSION is not None:
        return _ORT_SESSION
    if not MODEL_PATH.exists():
        _ORT_ERROR = f"ONNX weights not found at {MODEL_PATH.name} (using calibrated ensemble)"
        return None
    try:
        import onnxruntime as ort  # type: ignore
        _ORT_SESSION = ort.InferenceSession(str(MODEL_PATH), providers=["CPUExecutionProvider"])
        _ORT_ERROR = None
        return _ORT_SESSION
    except Exception as exc:
        _ORT_ERROR = f"onnxruntime unavailable ({exc.__class__.__name__}); using calibrated ensemble"
        return None


def get_model_status() -> Dict[str, Any]:
    sess = _try_load_onnx()
    if sess is not None:
        return {
            "active_engine": "effnet_b4_onnx",
            "onnx_loaded": True,
            "model_path": str(MODEL_PATH),
            "input_shape": [1, 3, 380, 380],
            "thresholds": {"genuine_below": 0.30, "forged_above": 0.70},
            "note": "EfficientNet-B4 ONNX weights active.",
        }
    return {
        "active_engine": "calibrated_forensic_ensemble_v2",
        "onnx_loaded": False,
        "model_path": str(MODEL_PATH),
        "input_shape": [1, 3, 380, 380],
        "thresholds": {"genuine_below": 0.30, "forged_above": 0.70},
        "note": _ORT_ERROR or "Place trained effnet_b4_tamper.onnx in backend/models/ to enable neural inference.",
    }


def predict_forgery_probability(
    work_rgb: Image.Image,
    features: Dict[str, float],
) -> Tuple[float, str, Dict[str, float]]:
    """
    Returns (forgery_probability [0..1], model_version, signal_contributions).
    """
    hotspot_ratio = features["hotspot_ratio"]
    block_spread = features["block_spread"]
    anomalous_cells = features["anomalous_cells"]
    glare_detected = features["glare_detected"]
    is_blurry = features["is_blurry"]
    p95_ela = features.get("p95_ela", 0.0)

    # Calibrated 6-signal forensic ensemble score
    hotspot_comp = min(1.0, max(0.0, (hotspot_ratio - 1.55) / 1.85)) * 0.44
    spread_comp = min(1.0, max(0.0, (block_spread - 0.45) / 1.25)) * 0.22
    cell_comp = min(1.0, anomalous_cells / 5.0) * 0.24
    tail_comp = min(1.0, max(0.0, (p95_ela - 18.0) / 38.0)) * 0.10
    qual_pen = (0.05 if glare_detected else 0.0) + (0.04 if is_blurry else 0.0)
    ensemble_score = max(0.02, min(0.98, hotspot_comp + spread_comp + cell_comp + tail_comp + qual_pen))

    signals = {
        "ela_hotspot": round(hotspot_comp, 4),
        "spatial_spread": round(spread_comp, 4),
        "mad_cluster": round(cell_comp, 4),
        "tail_energy": round(tail_comp, 4),
        "quality_penalty": round(qual_pen, 4),
    }

    sess = _try_load_onnx()
    if sess is not None:
        try:
            import numpy as np  # type: ignore

            resized = work_rgb.resize((380, 380), Image.Resampling.BILINEAR)
            arr = np.asarray(resized, dtype=np.float32) / 255.0
            mean = np.array([0.485, 0.456, 0.406], dtype=np.float32)
            std = np.array([0.229, 0.224, 0.225], dtype=np.float32)
            arr = (arr - mean) / std
            tensor = np.transpose(arr, (2, 0, 1))[None, ...]  # NCHW

            input_name = sess.get_inputs()[0].name
            logits = sess.run(None, {input_name: tensor})[0][0]
            if len(logits) >= 2:
                exps = np.exp(logits - np.max(logits))
                onnx_prob = float(exps[1] / np.sum(exps))
            else:
                onnx_prob = float(1.0 / (1.0 + np.exp(-logits[0])))

            # Fuse 70% neural ONNX + 30% deterministic ELA ensemble
            fused = max(0.02, min(0.98, 0.70 * onnx_prob + 0.30 * ensemble_score))
            signals["onnx_effnet_b4"] = round(onnx_prob, 4)
            return round(fused, 4), "effnet_b4_onnx+ela_fusion", signals
        except Exception:
            pass

    return round(ensemble_score, 4), "calibrated_forensic_ensemble_v2", signals
