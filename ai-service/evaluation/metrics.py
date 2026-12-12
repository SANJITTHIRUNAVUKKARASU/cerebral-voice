from typing import Dict, List
import numpy as np


def compute_mae(y_true: List[float], y_pred: List[float]) -> float:
    arr_t = np.asarray(y_true, dtype=np.float64)
    arr_p = np.asarray(y_pred, dtype=np.float64)
    return float(np.mean(np.abs(arr_t - arr_p)))


def compute_ccc(y_true: List[float], y_pred: List[float]) -> float:
    """Concordance Correlation Coefficient for continuous arousal/valence evaluation."""
    t = np.asarray(y_true, dtype=np.float64)
    p = np.asarray(y_pred, dtype=np.float64)
    if len(t) < 2:
        return 0.0
    mean_t, mean_p = np.mean(t), np.mean(p)
    var_t, var_p = np.var(t), np.var(p)
    cov = np.mean((t - mean_t) * (p - mean_p))
    denom = var_t + var_p + (mean_t - mean_p) ** 2
    return float((2.0 * cov) / denom) if denom > 1e-12 else 0.0


def compute_matched_text_consistency(
    neutral_scores: List[float],
    distressed_scores: List[float],
) -> Dict[str, float]:
    """
    Evaluate content-invariance: identical lexical script spoken in calm vs. distressed tone
    must produce a measurable positive affect delta without lexical leakage.
    """
    n = np.asarray(neutral_scores, dtype=np.float64)
    d = np.asarray(distressed_scores, dtype=np.float64)
    delta = d - n
    return {
        "mean_delta": float(np.mean(delta)),
        "separation_rate": float(np.mean(delta > 0.15)),
    }


def compute_latency_summary(latencies_ms: List[float]) -> Dict[str, float]:
    arr = np.asarray(latencies_ms, dtype=np.float64)
    if len(arr) == 0:
        return {"p50_ms": 0.0, "p95_ms": 0.0}
    return {
        "p50_ms": float(np.percentile(arr, 50)),
        "p95_ms": float(np.percentile(arr, 95)),
    }
