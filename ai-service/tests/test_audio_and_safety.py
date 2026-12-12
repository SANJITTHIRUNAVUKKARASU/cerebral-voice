import io
import wave
import numpy as np
import pytest
from hypothesis import given, strategies as st
from fastapi.testclient import TestClient
import jwt

from app.audio.preprocessor import (
    TARGET_SAMPLE_RATE,
    generate_windows,
    load_wav_bytes,
    resample_to_16khz,
)
from app.core.config import settings
from app.main import app
from app.safety.kernel import evaluate_safety
from app.schemas.prediction import ActionEnum, AffectStateEnum, SafetyStateEnum


def _make_wav_bytes(sample_rate: int = 16000, duration_sec: float = 2.0) -> bytes:
    num_samples = int(sample_rate * duration_sec)
    t = np.linspace(0, duration_sec, num_samples, endpoint=False)
    signal = (0.2 * np.sin(2 * np.pi * 220.0 * t) * 32767).astype(np.int16)
    buf = io.BytesIO()
    with wave.open(buf, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        wf.writeframes(signal.tobytes())
    return buf.getvalue()


def test_health_endpoint() -> None:
    client = TestClient(app)
    resp = client.get("/health")
    assert resp.status_code == 200
    assert resp.json()["status"] == "ok"


def test_resample_8khz_to_16khz_and_windowing() -> None:
    wav_bytes = _make_wav_bytes(sample_rate=8000, duration_sec=2.0)
    mono, sr, channels = load_wav_bytes(wav_bytes)
    assert sr == 8000
    assert channels == 1

    resampled = resample_to_16khz(mono, sr)
    assert len(resampled) == 32000

    windows = generate_windows(resampled, TARGET_SAMPLE_RATE)
    # 2.0s audio with 1.0s window and 0.5s hop -> 3 windows: [0-1000], [500-1500], [1000-2000]
    assert len(windows) == 3
    assert windows[0].start_ms == 0 and windows[0].end_ms == 1000
    assert windows[1].start_ms == 500 and windows[1].end_ms == 1500
    assert windows[2].start_ms == 1000 and windows[2].end_ms == 2000


def test_analyze_audio_endpoint() -> None:
    client = TestClient(app)
    wav_bytes = _make_wav_bytes(sample_rate=16000, duration_sec=1.5)
    resp = client.post(
        "/api/v1/audio/analyze",
        data={"session_id": "b89a1a20-1234-4567-8910-123456789abc"},
        files={"audio": ("sample.wav", wav_bytes, "audio/wav")},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["windows_processed"] == 2
    assert body["predictions"][0]["schema_version"] == "1.0"


def test_websocket_rejects_invalid_token() -> None:
    client = TestClient(app)
    with pytest.raises(Exception):
        with client.websocket_connect("/ws/v1/sessions/sess-1?token=invalid"):
            pass


def test_websocket_valid_token_and_sequence_gap_fails_closed() -> None:
    client = TestClient(app)
    session_id = "b89a1a20-1234-4567-8910-123456789abc"
    token = jwt.encode({"session_id": session_id}, settings.stream_token_secret, algorithm="HS256")
    with client.websocket_connect(f"/ws/v1/sessions/{session_id}?token={token}") as ws:
        ws.send_json({"sequence": 99})  # Out of order (expected 1)
        msg = ws.receive_json()
        assert msg["event"] == "safety.fail_closed"
        assert msg["safety"]["state"] == "HUMAN_REVIEW"
        assert msg["safety"]["latched"] is True
        assert "CONTINUE" not in msg["safety"]["allowed_actions"]


@given(
    arousal=st.floats(min_value=0.0, max_value=1.0, allow_nan=False),
    valence=st.floats(min_value=-1.0, max_value=1.0, allow_nan=False),
    confidence=st.floats(min_value=0.0, max_value=1.0, allow_nan=False),
    state=st.sampled_from(list(AffectStateEnum)),
)
def test_safety_latch_never_clears_and_never_allows_continue(
    arousal: float,
    valence: float,
    confidence: float,
    state: AffectStateEnum,
) -> None:
    """Property test: once distress_latched=True, CONTINUE is never permitted."""
    result = evaluate_safety(
        current_state=SafetyStateEnum.HUMAN_REVIEW,
        distress_latched=True,
        arousal=arousal,
        valence=valence,
        predicted_state=state,
        confidence=confidence,
    )
    assert result.latched is True
    assert result.state == SafetyStateEnum.HUMAN_REVIEW
    assert ActionEnum.CONTINUE not in result.allowed_actions
