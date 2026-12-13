from typing import Dict, List
from fastapi import APIRouter, File, Form, HTTPException, UploadFile

from app.audio.preprocessor import (
    TARGET_SAMPLE_RATE,
    generate_windows,
    load_wav_bytes,
    resample_to_16khz,
)
from app.core.config import settings
from app.inference.predictor import predict_window
from app.safety.kernel import evaluate_safety
from app.schemas.prediction import (
    AudioValidationResult,
    PredictionResponse,
    SafetyEvaluateRequest,
    SafetyPayload,
    SafetyStateEnum,
)

router = APIRouter()

# In-memory session status cache for Sprint 1
SESSION_STATUS_STORE: Dict[str, dict] = {}


@router.get("/health")
async def health_check() -> dict:
    return {
        "status": "ok",
        "service": settings.app_name,
        "model_version": settings.model_version,
    }


@router.get("/api/v1/models/status")
async def models_status() -> dict:
    return {
        "active_version": "cva-cremad-ravdess-0.3-mlp",
        "encoder": "38-dim Acoustic + F0 Pitch + 16-band Log-Mel MLP (CREMA-D + RAVDESS + en-IN)",
        "onnx_ready": False,
        "opensmile_available": True,
    }


@router.post("/api/v1/audio/validate", response_model=AudioValidationResult)
async def validate_audio(audio: UploadFile = File(...)) -> AudioValidationResult:
    data = await audio.read()
    try:
        mono, sr, channels = load_wav_bytes(data)
        resampled = resample_to_16khz(mono, sr)
        windows = generate_windows(resampled, TARGET_SAMPLE_RATE)
        duration_ms = int(round(len(resampled) * 1000 / TARGET_SAMPLE_RATE))
        return AudioValidationResult(
            valid=True,
            sample_rate=sr,
            channels=channels,
            duration_ms=duration_ms,
            window_count=len(windows),
            message="Valid WAV audio.",
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@router.post("/api/v1/audio/analyze")
async def analyze_audio(
    session_id: str = Form(...),
    audio: UploadFile = File(...),
) -> dict:
    data = await audio.read()
    try:
        mono, sr, _ = load_wav_bytes(data)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    resampled = resample_to_16khz(mono, sr)
    windows = generate_windows(resampled, TARGET_SAMPLE_RATE)

    predictions: List[PredictionResponse] = []
    current_safety = SafetyStateEnum.NORMAL
    latched = False

    for w in windows:
        pred = predict_window(
            session_id=session_id,
            start_ms=w.start_ms,
            end_ms=w.end_ms,
            samples=w.samples,
            current_safety_state=current_safety,
            distress_latched=latched,
        )
        current_safety = pred.safety.state
        latched = pred.safety.latched
        predictions.append(pred)

    SESSION_STATUS_STORE[session_id] = {
        "session_id": session_id,
        "status": "completed",
        "windows_processed": len(predictions),
        "safety_state": current_safety.value,
        "latched": latched,
    }

    return {
        "session_id": session_id,
        "status": "completed",
        "windows_processed": len(predictions),
        "predictions": [p.model_dump() for p in predictions],
    }


@router.post("/api/v1/safety/evaluate", response_model=SafetyPayload)
async def safety_evaluate(req: SafetyEvaluateRequest) -> SafetyPayload:
    return evaluate_safety(
        current_state=req.current_state,
        distress_latched=req.distress_latched,
        arousal=req.arousal,
        valence=req.valence,
        predicted_state=req.predicted_state,
        confidence=req.confidence,
        stream_error=req.stream_error,
    )


@router.get("/api/v1/sessions/{session_id}/status")
async def session_status(session_id: str) -> dict:
    return SESSION_STATUS_STORE.get(
        session_id,
        {"session_id": session_id, "status": "unknown", "windows_processed": 0},
    )
