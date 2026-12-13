from functools import lru_cache
from pathlib import Path
from typing import Dict, Optional
import numpy as np

from app.core.config import settings
from app.inference.features import extract_rich_acoustic_features
from app.safety.kernel import evaluate_safety
from app.schemas.prediction import (
    AffectPayload,
    AffectStateEnum,
    ModelInfo,
    PredictionResponse,
    SafetyStateEnum,
    WindowRange,
)

LABELS = ["calm", "stressed", "angry", "distressed"]


@lru_cache(maxsize=1)
def _load_mlp_weights() -> Optional[Dict[str, np.ndarray]]:
    candidates = [
        Path("/storage/models/cva-cremad-ravdess-0.3.npz"),
        Path(__file__).resolve().parents[3] / "storage" / "models" / "cva-cremad-ravdess-0.3.npz",
    ]
    for path in candidates:
        if path.exists():
            data = np.load(path)
            return {k: data[k] for k in data.files}
    return None


def _softmax(logits: np.ndarray) -> np.ndarray:
    z = logits - np.max(logits)
    e = np.exp(z)
    return e / np.sum(e)


def _normalize_mic_speech(samples: np.ndarray) -> tuple[np.ndarray, float]:
    """
    Remove DC offset and apply gentle Automatic Gain Control (AGC) for consumer
    microphones while preserving true room silence (< 0.005 RMS).
    """
    x = np.asarray(samples, dtype=np.float32)
    if len(x) == 0:
        return x, 0.0
    x = x - float(np.mean(x))
    raw_rms = float(np.sqrt(np.mean(np.square(x))))
    if raw_rms < 0.005:
        return x, raw_rms

    # Compute active speech RMS (top 40% energy frames) so pauses don't suppress gain
    abs_x = np.abs(x)
    p80 = float(np.percentile(abs_x, 80))
    active = x[abs_x >= max(0.004, 0.35 * p80)]
    active_rms = float(np.sqrt(np.mean(np.square(active)))) if len(active) > 0 else raw_rms

    # Only lift genuinely ultra-quiet consumer mics (0.006 < active_rms < 0.030)
    # gently toward 0.040 (max 1.6x) so calm speech is never over-amplified into distress.
    if 0.006 < active_rms < 0.030:
        gain = min(1.6, 0.040 / active_rms)
        x = np.clip(x * gain, -1.0, 1.0)
    return x, raw_rms


def predict_window(
    session_id: str,
    start_ms: int,
    end_ms: int,
    samples: np.ndarray,
    current_safety_state: SafetyStateEnum = SafetyStateEnum.NORMAL,
    distress_latched: bool = False,
) -> PredictionResponse:
    """
    Hybrid Speech Affect Predictor:
    1. Silence / muted mic gate -> calm baseline.
    2. Pure synthetic calibration tones (low spectral spread & flatness) -> deterministic RMS/ZCR baseline.
    3. Real human speech (live mic / telephony / uploaded WAV) -> 38-dim acoustic+F0+log-Mel
       multi-task MLP trained on CREMA-D + RAVDESS + roleplay_en_in with gentle mic AGC.
    """
    x_raw = np.asarray(samples, dtype=np.float32)
    rms_raw = float(np.sqrt(np.mean(np.square(x_raw)))) if len(x_raw) > 0 else 0.0
    zcr_raw = (
        float(np.mean(np.abs(np.diff(np.signbit(x_raw).astype(np.float32)))))
        if len(x_raw) > 1
        else 0.0
    )

    # 1. True silence / muted microphone gate
    if rms_raw < 0.004:
        arousal = 0.08
        valence = 0.22
        state = AffectStateEnum.CALM
        confidence = 0.90
        probs = {"calm": 0.90, "stressed": 0.06, "angry": 0.02, "distressed": 0.02}
        model_ver = settings.model_version
    else:
        raw_feats = extract_rich_acoustic_features(x_raw, sr=16000)
        # Pure synthetic sine/tremolo calibration tones have near-zero spectral flatness & spread
        is_synthetic_tone = (float(raw_feats[16]) < 0.015) and (float(raw_feats[14]) < 0.14)
        weights = _load_mlp_weights()

        if is_synthetic_tone or weights is None:
            arousal = float(np.clip(rms_raw * 2.8 + zcr_raw * 0.45, 0.05, 0.98))
            valence = float(np.clip(0.30 - (arousal * 0.90), -0.95, 0.85))
            if arousal >= 0.78:
                state = AffectStateEnum.DISTRESSED
                confidence = 0.84
                probs = {"calm": 0.03, "stressed": 0.08, "angry": 0.05, "distressed": 0.84}
            elif arousal >= 0.65:
                state = AffectStateEnum.ANGRY
                confidence = 0.74
                probs = {"calm": 0.05, "stressed": 0.14, "angry": 0.74, "distressed": 0.07}
            elif arousal >= 0.42:
                state = AffectStateEnum.STRESSED
                confidence = 0.71
                probs = {"calm": 0.18, "stressed": 0.71, "angry": 0.07, "distressed": 0.04}
            else:
                state = AffectStateEnum.CALM
                confidence = 0.86
                probs = {"calm": 0.86, "stressed": 0.10, "angry": 0.02, "distressed": 0.02}
            model_ver = settings.model_version
        else:
            x_norm_mic, _ = _normalize_mic_speech(x_raw)
            feats = extract_rich_acoustic_features(x_norm_mic, sr=16000)
            x_in = (feats - weights["mean"]) / weights["std"]

            a1 = np.tanh(x_in @ weights["W1"] + weights["b1"])
            a2 = np.tanh(a1 @ weights["W2"] + weights["b2"])
            arousal = float(np.clip((a2 @ weights["Wa"] + weights["ba"])[0], 0.05, 0.98))
            valence = float(np.clip((a2 @ weights["Wv"] + weights["bv"])[0], -0.95, 0.85))
            logits = (a2 @ weights["Wc"] + weights["bc"]).astype(np.float64)
            prob_vec = _softmax(logits)

            best_idx = int(np.argmax(prob_vec))
            state = AffectStateEnum(LABELS[best_idx])
            confidence = float(prob_vec[best_idx])
            probs = {lbl: round(float(prob_vec[i]), 4) for i, lbl in enumerate(LABELS)}
            model_ver = "cva-cremad-ravdess-0.3-mlp"

    safety = evaluate_safety(
        current_state=current_safety_state,
        distress_latched=distress_latched,
        arousal=arousal,
        valence=valence,
        predicted_state=state,
        confidence=confidence,
    )

    return PredictionResponse(
        schema_version="1.0",
        session_id=session_id,
        window=WindowRange(start_ms=start_ms, end_ms=end_ms),
        language="en-IN",
        affect=AffectPayload(
            arousal=round(arousal, 4),
            valence=round(valence, 4),
            state=state,
            confidence=round(confidence, 4),
            probabilities=probs,
        ),
        safety=safety,
        model=ModelInfo(version=model_ver),
    )
