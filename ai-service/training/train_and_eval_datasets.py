import csv
import io
import json
import time
from pathlib import Path
from typing import Dict, List
import numpy as np
import soundfile as sf

from app.audio.preprocessor import TARGET_SAMPLE_RATE, resample_to_16khz
from app.inference.features import extract_rich_acoustic_features
from evaluation.metrics import compute_ccc, compute_latency_summary, compute_mae, compute_matched_text_consistency

LABELS = ["calm", "stressed", "angry", "distressed"]
LABEL_TO_IDX = {l: i for i, l in enumerate(LABELS)}


def _load_any_wav(data: bytes) -> tuple[np.ndarray, int]:
    samples, sr = sf.read(io.BytesIO(data), dtype="float32", always_2d=True)
    mono = samples.mean(axis=1) if samples.shape[1] > 1 else samples[:, 0]
    if len(mono) == 0:
        raise ValueError("Empty WAV")
    return mono.astype(np.float32), int(sr)


def macro_f1_score(y_true: np.ndarray, y_pred: np.ndarray, num_classes: int = 4) -> float:
    f1s = []
    for c in range(num_classes):
        tp = float(np.sum((y_true == c) & (y_pred == c)))
        fp = float(np.sum((y_true != c) & (y_pred == c)))
        fn = float(np.sum((y_true == c) & (y_pred != c)))
        denom = 2.0 * tp + fp + fn
        f1s.append((2.0 * tp / denom) if denom > 0 else 0.0)
    return float(np.mean(f1s))


def _softmax(logits: np.ndarray) -> np.ndarray:
    z = logits - np.max(logits, axis=-1, keepdims=True)
    e = np.exp(z)
    return e / np.sum(e, axis=-1, keepdims=True)


def _train_numpy_mlp(
    X_tr: np.ndarray,
    y_tr: np.ndarray,
    a_tr: np.ndarray,
    v_tr: np.ndarray,
    epochs: int = 160,
    batch_size: int = 128,
    lr: float = 2e-3,
    weight_decay: float = 1e-3,
    seed: int = 42,
) -> dict:
    """
    Pure-NumPy 2-layer multi-task MLP (38 -> 96 -> 48 -> [arousal, valence, 4-class logits])
    trained with Adam + class-balanced Cross-Entropy + MSE losses.
    """
    rng = np.random.default_rng(seed)
    in_dim = X_tr.shape[1]
    h1, h2 = 96, 48
    n_cls = len(LABELS)

    # Class weights for balanced Macro-F1
    counts = np.bincount(y_tr, minlength=n_cls).astype(np.float64)
    cls_weights = (len(y_tr) / (n_cls * np.maximum(counts, 1.0))).astype(np.float32)

    params = {
        "W1": (rng.normal(0, np.sqrt(2.0 / in_dim), (in_dim, h1))).astype(np.float32),
        "b1": np.zeros(h1, dtype=np.float32),
        "W2": (rng.normal(0, np.sqrt(2.0 / h1), (h1, h2))).astype(np.float32),
        "b2": np.zeros(h2, dtype=np.float32),
        "Wa": (rng.normal(0, np.sqrt(1.0 / h2), (h2, 1))).astype(np.float32),
        "ba": np.zeros(1, dtype=np.float32),
        "Wv": (rng.normal(0, np.sqrt(1.0 / h2), (h2, 1))).astype(np.float32),
        "bv": np.zeros(1, dtype=np.float32),
        "Wc": (rng.normal(0, np.sqrt(1.0 / h2), (h2, n_cls))).astype(np.float32),
        "bc": np.zeros(n_cls, dtype=np.float32),
    }

    m = {k: np.zeros_like(v) for k, v in params.items()}
    v = {k: np.zeros_like(v) for k, v in params.items()}
    step = 0
    n = len(X_tr)

    for epoch in range(epochs):
        perm = rng.permutation(n)
        cur_lr = lr * 0.5 * (1.0 + np.cos(np.pi * epoch / epochs))
        for start in range(0, n, batch_size):
            idx = perm[start : start + batch_size]
            xb = X_tr[idx]
            yb = y_tr[idx]
            ab = a_tr[idx, None]
            vb = v_tr[idx, None]
            bs = float(len(idx))

            # Forward (tanh hidden activations for smooth bounded gradients)
            z1 = xb @ params["W1"] + params["b1"]
            a1 = np.tanh(z1)
            z2 = a1 @ params["W2"] + params["b2"]
            a2 = np.tanh(z2)

            pa = a2 @ params["Wa"] + params["ba"]
            pv = a2 @ params["Wv"] + params["bv"]
            logits = a2 @ params["Wc"] + params["bc"]
            probs = _softmax(logits)

            # Gradients
            d_pa = (2.0 / bs) * (pa - ab) * 1.5
            d_pv = (2.0 / bs) * (pv - vb) * 1.5

            onehot = np.eye(n_cls, dtype=np.float32)[yb]
            sample_w = cls_weights[yb][:, None]
            d_logits = ((probs - onehot) * sample_w) / bs

            grads = {}
            grads["Wa"] = a2.T @ d_pa + weight_decay * params["Wa"]
            grads["ba"] = np.sum(d_pa, axis=0)
            grads["Wv"] = a2.T @ d_pv + weight_decay * params["Wv"]
            grads["bv"] = np.sum(d_pv, axis=0)
            grads["Wc"] = a2.T @ d_logits + weight_decay * params["Wc"]
            grads["bc"] = np.sum(d_logits, axis=0)

            d_a2 = d_pa @ params["Wa"].T + d_pv @ params["Wv"].T + d_logits @ params["Wc"].T
            d_z2 = d_a2 * (1.0 - a2 ** 2)
            grads["W2"] = a1.T @ d_z2 + weight_decay * params["W2"]
            grads["b2"] = np.sum(d_z2, axis=0)

            d_a1 = d_z2 @ params["W2"].T
            d_z1 = d_a1 * (1.0 - a1 ** 2)
            grads["W1"] = xb.T @ d_z1 + weight_decay * params["W1"]
            grads["b1"] = np.sum(d_z1, axis=0)

            step += 1
            for k in params:
                g = np.clip(grads[k], -5.0, 5.0)
                m[k] = 0.9 * m[k] + 0.1 * g
                v[k] = 0.999 * v[k] + 0.001 * (g ** 2)
                m_hat = m[k] / (1.0 - 0.9 ** step)
                v_hat = v[k] / (1.0 - 0.999 ** step)
                params[k] -= cur_lr * m_hat / (np.sqrt(v_hat) + 1e-8)

    return params


def predict_mlp(x_norm: np.ndarray, params: dict) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    a1 = np.tanh(x_norm @ params["W1"] + params["b1"])
    a2 = np.tanh(a1 @ params["W2"] + params["b2"])
    pa = np.clip(a2 @ params["Wa"] + params["ba"], 0.05, 0.98).flatten()
    pv = np.clip(a2 @ params["Wv"] + params["bv"], -0.95, 0.85).flatten()
    probs = _softmax(a2 @ params["Wc"] + params["bc"])
    return pa, pv, probs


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
            mono, sr = _load_any_wav(wav_file.read_bytes())
        except Exception:
            continue
        mono16 = resample_to_16khz(mono, sr)
        feats = extract_rich_acoustic_features(mono16, TARGET_SAMPLE_RATE)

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

    mean = X_tr.mean(axis=0).astype(np.float32)
    std = (X_tr.std(axis=0) + 1e-6).astype(np.float32)
    X_tr_n = (X_tr - mean) / std
    X_te_n = (X_te - mean) / std

    params = _train_numpy_mlp(X_tr_n, y_tr, a_tr, v_tr)

    latencies_ms: List[float] = []
    pred_a, pred_v, pred_y = [], [], []
    for i in range(len(X_te_n)):
        t0 = time.perf_counter()
        pa, pv, probs = predict_mlp(X_te_n[i : i + 1], params)
        py = int(np.argmax(probs[0]))
        latencies_ms.append((time.perf_counter() - t0) * 1000.0)
        pred_a.append(float(pa[0]))
        pred_v.append(float(pv[0]))
        pred_y.append(py)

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
        "model_version": "cva-cremad-ravdess-0.3-mlp",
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
        output_dir / "cva-cremad-ravdess-0.3.npz",
        mean=mean,
        std=std,
        **params,
    )
    (output_dir / "evaluation_report.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    return report


if __name__ == "__main__":
    datasets_dir = Path(__file__).resolve().parents[1] / "datasets"
    models_dir = Path(__file__).resolve().parents[2] / "storage" / "models"
    res = train_and_evaluate(datasets_dir, models_dir)
    print(json.dumps(res, indent=2))
