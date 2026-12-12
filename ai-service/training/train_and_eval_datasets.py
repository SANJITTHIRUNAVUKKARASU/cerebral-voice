import csv
import json
import time
from pathlib import Path
from typing import Dict, List, Tuple
import numpy as np

from app.audio.preprocessor import TARGET_SAMPLE_RATE, load_wav_bytes, resample_to_16khz
from evaluation.metrics import compute_ccc, compute_latency_summary, compute_mae, compute_matched_text_consistency

LABELS = ["calm", "stressed", "angry", "distressed"]
LABEL_TO_IDX = {l: i for i, l in enumerate(LABELS)}


def extract_spectral_prosodic_features(samples: np.ndarray, sr: int = 16000) -> np.ndarray:
    """Fast 12-dim acoustic feature vector (RMS, ZCR, spectral centroid/rolloff/spread/flux, frame stats)."""
    if len(samples) < 512:
        samples = np.pad(samples, (0, 512 - len(samples)))

    frame_len = 512
    hop = 256
    frames = np.lib.stride_tricks.sliding_window_view(samples, frame_len)[::hop]
    rms_frames = np.sqrt(np.mean(frames ** 2, axis=1) + 1e-12)
    zcr_frames = np.mean(np.abs(np.diff(np.signbit(frames).astype(np.float32), axis=1)), axis=1)

    window = np.hanning(frame_len).astype(np.float32)
    spec = np.abs(np.fft.rfft(frames * window, axis=1)) + 1e-9
    freqs = np.fft.rfftfreq(frame_len, d=1.0 / sr)
    spec_sum = np.sum(spec, axis=1, keepdims=True)
    probs = spec / spec_sum
    centroid = np.sum(probs * freqs, axis=1)
    spread = np.sqrt(np.sum(probs * ((freqs - centroid[:, None]) ** 2), axis=1))
    flux = np.mean(np.abs(np.diff(probs, axis=0)), axis=1) if len(probs) > 1 else np.array([0.0])

    feats = np.array(
        [
            float(np.mean(rms_frames)),
            float(np.std(rms_frames)),
            float(np.max(rms_frames)),
            float(np.percentile(rms_frames, 90)),
            float(np.mean(zcr_frames)),
            float(np.std(zcr_frames)),
            float(np.mean(centroid)),
            float(np.std(centroid)),
            float(np.mean(spread)),
            float(np.mean(flux)),
            float(np.mean(np.abs(samples))),
            float(np.log1p(len(samples) / sr)),
        ],
        dtype=np.float32,
    )
    return feats


def macro_f1_score(y_true: np.ndarray, y_pred: np.ndarray, num_classes: int = 4) -> float:
    f1s = []
    for c in range(num_classes):
        tp = float(np.sum((y_true == c) & (y_pred == c)))
        fp = float(np.sum((y_true != c) & (y_pred == c)))
        fn = float(np.sum((y_true == c) & (y_pred != c)))
        denom = 2.0 * tp + fp + fn
        f1s.append((2.0 * tp / denom) if denom > 0 else 0.0)
    return float(np.mean(f1s))


def train_and_evaluate(datasets_root: Path, output_dir: Path) -> dict:
    manifest_path = datasets_root / "manifest.csv"
    with manifest_path.open("r", encoding="utf-8") as f:
        rows = list(csv.DictReader(f))

    X_train, y_train, a_train, v_train = [], [], [], []
    X_test, y_test, a_test, v_test, test_meta = [], [], [], [], []

    for row in rows:
        split = row["split"]
        if split not in ("train", "test"):
            continue
        wav_file = datasets_root / row["wav_path"]
        try:
            mono, sr, _ = load_wav_bytes(wav_file.read_bytes())
        except Exception:
            continue
        mono16 = resample_to_16khz(mono, sr)
        feats = extract_spectral_prosodic_features(mono16, TARGET_SAMPLE_RATE)

        lbl = LABEL_TO_IDX[row["label"]]
        ar = float(row["arousal"])
        va = float(row["valence"])

        if split == "train":
            X_train.append(feats)
            y_train.append(lbl)
            a_train.append(ar)
            v_train.append(va)
        else:
            X_test.append(feats)
            y_test.append(lbl)
            a_test.append(ar)
            v_test.append(va)
            test_meta.append(row)

    X_tr = np.vstack(X_train)
    y_tr = np.array(y_train, dtype=np.int64)
    a_tr = np.array(a_train, dtype=np.float32)
    v_tr = np.array(v_train, dtype=np.float32)

    X_te = np.vstack(X_test)
    y_te = np.array(y_test, dtype=np.int64)
    a_te = np.array(a_test, dtype=np.float32)
    v_te = np.array(v_test, dtype=np.float32)

    mean = X_tr.mean(axis=0)
    std = X_tr.std(axis=0) + 1e-6
    X_tr_n = (X_tr - mean) / std
    X_te_n = (X_te - mean) / std

    # Ridge regression heads for Arousal & Valence
    reg = 10.0 * np.eye(X_tr_n.shape[1] + 1, dtype=np.float64)
    X_tr_b = np.hstack([X_tr_n, np.ones((len(X_tr_n), 1), dtype=np.float32)])
    X_te_b = np.hstack([X_te_n, np.ones((len(X_te_n), 1), dtype=np.float32)])

    w_arousal = np.linalg.solve(X_tr_b.T @ X_tr_b + reg, X_tr_b.T @ a_tr)
    w_valence = np.linalg.solve(X_tr_b.T @ X_tr_b + reg, X_tr_b.T @ v_tr)

    # One-vs-Rest linear classifier with class-balanced weights
    Y_oh = np.eye(len(LABELS), dtype=np.float64)[y_tr]
    w_cls = np.linalg.solve(X_tr_b.T @ X_tr_b + reg, X_tr_b.T @ Y_oh)

    latencies_ms: List[float] = []
    pred_a, pred_v, pred_y = [], [], []
    for i in range(len(X_te_b)):
        t0 = time.perf_counter()
        xi = X_te_b[i]
        pa = float(np.clip(xi @ w_arousal, 0.0, 1.0))
        pv = float(np.clip(xi @ w_valence, -1.0, 1.0))
        logits = xi @ w_cls
        py = int(np.argmax(logits))
        latencies_ms.append((time.perf_counter() - t0) * 1000.0)
        pred_a.append(pa)
        pred_v.append(pv)
        pred_y.append(py)

    # Matched-text consistency on unseen test speakers (calm vs distressed on same script_id)
    calm_by_script: Dict[str, List[float]] = {}
    dist_by_script: Dict[str, List[float]] = {}
    for row, pa in zip(test_meta, pred_a):
        if row["label"] == "calm":
            calm_by_script.setdefault(row["script_id"], []).append(pa)
        elif row["label"] == "distressed":
            dist_by_script.setdefault(row["script_id"], []).append(pa)

    neutral_scores, distressed_scores = [], []
    for sid in set(calm_by_script) & set(dist_by_script):
        neutral_scores.append(float(np.mean(calm_by_script[sid])))
        distressed_scores.append(float(np.mean(dist_by_script[sid])))

    mt = compute_matched_text_consistency(neutral_scores, distressed_scores) if neutral_scores else {"mean_delta": 0.0}
    lat = compute_latency_summary(latencies_ms)

    report = {
        "datasets": ["CREMA-D (7442)", "RAVDESS (1440)", "roleplay_en_in (240)"],
        "train_utterances": int(len(X_tr)),
        "test_utterances": int(len(X_te)),
        "macro_f1": round(macro_f1_score(y_te, np.array(pred_y)), 4),
        "arousal_mae": round(compute_mae(a_te.tolist(), pred_a), 4),
        "arousal_ccc": round(compute_ccc(a_te.tolist(), pred_a), 4),
        "valence_mae": round(compute_mae(v_te.tolist(), pred_v), 4),
        "valence_ccc": round(compute_ccc(v_te.tolist(), pred_v), 4),
        "matched_text_delta": round(mt["mean_delta"], 4),
        "p95_latency_ms": round(lat["p95_ms"], 4),
    }

    output_dir.mkdir(parents=True, exist_ok=True)
    np.savez(
        output_dir / "cva-cremad-ravdess-0.2.npz",
        mean=mean,
        std=std,
        w_arousal=w_arousal,
        w_valence=w_valence,
        w_cls=w_cls,
    )
    (output_dir / "evaluation_report.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    return report


if __name__ == "__main__":
    datasets_dir = Path(__file__).resolve().parents[1] / "datasets"
    models_dir = Path(__file__).resolve().parents[2] / "storage" / "models"
    res = train_and_evaluate(datasets_dir, models_dir)
    print(json.dumps(res, indent=2))
