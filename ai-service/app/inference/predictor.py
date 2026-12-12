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
    Sprint 1 acoustic baseline predictor.
    Computes deterministic RMS energy and zero-crossing rate proxies from real audio
    samples until trained WavLM + eGeMAPS + GRU weights are attached.
    """
    rms = float(np.sqrt(np.mean(np.square(samples)))) if len(samples) > 0 else 0.0
    zcr = (
        float(np.mean(np.abs(np.diff(np.signbit(samples).astype(np.float32)))))
        if len(samples) > 1
        else 0.0
    )

    arousal = float(np.clip(rms * 3.5 + zcr * 0.4, 0.05, 0.98))
    valence = float(np.clip(0.25 - (arousal * 0.7), -0.95, 0.85))

    if arousal >= 0.75:
        state = AffectStateEnum.STRESSED
        confidence = 0.72
        probs = {"calm": 0.08, "stressed": 0.72, "angry": 0.10, "distressed": 0.10}
    elif arousal >= 0.45:
        state = AffectStateEnum.STRESSED
        confidence = 0.62
        probs = {"calm": 0.25, "stressed": 0.62, "angry": 0.08, "distressed": 0.05}
    else:
        state = AffectStateEnum.CALM
        confidence = 0.80
        probs = {"calm": 0.80, "stressed": 0.15, "angry": 0.03, "distressed": 0.02}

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
