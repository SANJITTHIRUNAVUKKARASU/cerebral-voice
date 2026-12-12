import numpy as np

from app.core.config import settings
from app.safety.kernel import evaluate_safety
from app.schemas.prediction import (
    AffectPayload,
    AffectStateEnum,
    ModelInfo,
    PredictionResponse,
    SafetyStateEnum,
    WindowRange,
)


def predict_window(
    session_id: str,
    start_ms: int,
    end_ms: int,
    samples: np.ndarray,
    current_safety_state: SafetyStateEnum = SafetyStateEnum.NORMAL,
    distress_latched: bool = False,
) -> PredictionResponse:
    """
    Acoustic baseline predictor using real RMS energy and Zero-Crossing Rate (ZCR).
    Maps acoustic intensity and pitch-proxy into the 4 validated affect classes:
    calm, stressed, angry, distressed.
    """
    rms = float(np.sqrt(np.mean(np.square(samples)))) if len(samples) > 0 else 0.0
    zcr = (
        float(np.mean(np.abs(np.diff(np.signbit(samples).astype(np.float32)))))
        if len(samples) > 1
        else 0.0
    )

    arousal = float(np.clip(rms * 2.8 + zcr * 0.45, 0.05, 0.98))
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
        model=ModelInfo(version=settings.model_version),
    )
