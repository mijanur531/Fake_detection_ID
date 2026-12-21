export const PIPELINE_STAGES = [
  {
    step: "STAGE 01",
    title: "OpenCV Quality Gate",
    desc: "EXIF orientation fix, metadata strip, 25 MP bomb cap, Laplacian blur check, HSV glare mask, and 4-corner homography warp.",
  },
  {
    step: "STAGE 02",
    title: "Raw-Space Fixed ELA",
    desc: "JPEG re-compression computed before resizing (alpha=15.0) preserves 8×8 DCT block boundaries and avoids train/serve skew.",
  },
  {
    step: "STAGE 03",
    title: "6-Ch ONNX Classifier",
    desc: "RGB + ELA EfficientNet-B4 (timm) exported at opset 17 with Temperature Scaling (T) for calibrated fraud probabilities.",
  },
  {
    step: "STAGE 04",
    title: "OCR & MRZ Logic",
    desc: "PaddleOCR + ICAO Doc 9303 TD1/TD3 checksum verification (including composite digit), date checks, and PII masking.",
  },
  {
    step: "STAGE 05",
    title: "Decision & Audit",
    desc: "3-tier thresholds (<0.30 Genuine, 0.30–0.70 Review, >0.70 Forged) plus rule overrides, S3 24h auto-purge, and human review.",
  },
];

export const KAGGLE_DATASETS = [
  {
    name: "CASIA 2.0 Image Tampering Detection",
    source: "Kaggle",
    role: "Stage-A pre-training (splicing & copy-move)",
    scale: "~12,614 images (3 GB)",
    url: "https://www.kaggle.com/datasets/divg07/casia-20-image-tampering-detection-dataset",
  },
  {
    name: "CASIA Splicing + Corrected GT Masks",
    source: "Kaggle",
    role: "Localization & Grad-CAM sanity checks",
    scale: "Corrected pixel masks",
    url: "https://www.kaggle.com/datasets/sagnikkayalcse52/casia-spicing-detection-localization",
  },
  {
    name: "CoMoFoD Copy-Move Forgery",
    source: "Kaggle",
    role: "Post-processing robustness (blur, noise, JPEG)",
    scale: "200+ forgery sets",
    url: "https://www.kaggle.com/datasets/tusharchauhan1898/comofod",
  },
  {
    name: "MIDV-500 (Kaggle Mirror)",
    source: "Kaggle",
    role: "4-corner perspective warp & genuine ID seeds",
    scale: "50 ID types (video frames)",
    url: "https://www.kaggle.com/datasets/kontheeboonmeeprakob/midv500",
  },
  {
    name: "MIDV-2020 Authentic Reference",
    source: "Kaggle",
    role: "Clean authentic ID templates & faces",
    scale: "Reference subset",
    url: "https://www.kaggle.com/datasets/malektirellil2/midv2020-authentic-copy-move-data/data",
  },
  {
    name: "Find It Again! (ICDAR 2023 SROIE)",
    source: "Kaggle",
    role: "Subtle text-only document forgery detection",
    scale: "988 scans (163 forged)",
    url: "https://www.kaggle.com/datasets/nikita2998/find-it-again-dataset/data",
  },
  {
    name: "Columbia Image Splicing",
    source: "Kaggle",
    role: "Zero-shot cross-dataset splicing benchmark",
    scale: "Evaluation set",
    url: "https://www.kaggle.com/datasets/shriya0/columbia",
  },
  {
    name: "Iranian National ID (Synthetic Mobile)",
    source: "Kaggle",
    role: "Uncontrolled mobile OCR & glare stress test",
    scale: "2,000 mobile photos",
    url: "https://www.kaggle.com/datasets/kibordevents/iranian-national-id-card-dataset/data",
  },
];

export const RAW_DATASETS = [
  {
    name: "SIDTD (CVC Barcelona)",
    source: "GitHub / arXiv",
    role: "Primary supervised ID tampering fine-tuning",
    scale: "10 countries (CC-BY-SA 2.5)",
    url: "https://github.com/Oriolrt/SIDTD_Dataset",
  },
  {
    name: "FantasyID (IJCB 2025 / DeepID)",
    source: "Zenodo (CC-BY 4.0)",
    role: "Gold-standard OOD test (face swap + diffusion text)",
    scale: "13 templates, 10 languages",
    url: "https://zenodo.org/records/17063366",
  },
  {
    name: "MIDV-2020 Official Portal",
    source: "Univ. La Rochelle",
    role: "Full video, scan, and photo archive",
    scale: "72,409 annotated images",
    url: "https://data.univ-lr.fr/datasets/697",
  },
  {
    name: "DocTamper (CVPR 2023)",
    source: "GitHub",
    role: "Large-scale document text-tampering pre-training",
    scale: "~170,000 images + masks",
    url: "https://github.com/qcf-568/DocTamper",
  },
  {
    name: "IDSpace (2026 Synthetic Benchmark)",
    source: "Hugging Face",
    role: "Multi-modality synthetic ID generation",
    scale: "359,240 synthetic IDs",
    url: "https://huggingface.co/datasets/cactuslab/IDSpace",
  },
  {
    name: "TruFor (CVPR 2023 Baseline)",
    source: "GitHub",
    role: "RGB + Noiseprint++ localization comparison",
    scale: "Train + eval code",
    url: "https://github.com/grip-unina/TruFor",
  },
];

export const TARGET_METRICS = [
  { metric: "ROC-AUC (In-Domain)", target: ">= 0.95", note: "Overall ranking separation" },
  { metric: "ROC-AUC (FantasyID OOD)", target: ">= 0.85", note: "Unseen diffusion & face-swap attacks" },
  { metric: "PR-AUC", target: ">= 0.94", note: "Robust under low fraud base rates" },
  { metric: "EER (FAR == FRR)", target: "<= 4.0%", note: "StratifiedGroupKFold (K=5)" },
  { metric: "Calibration (ECE)", target: "< 0.05", note: "After scalar Temperature Scaling (T)" },
  { metric: "CPU End-to-End Latency", target: "< 1.1s P50", note: "OpenCV + ONNX + OCR" },
];
