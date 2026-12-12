import json
import httpx
import numpy as np
from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Query

from app.audio.preprocessor import TARGET_SAMPLE_RATE, pcm16_bytes_to_float32
from app.core.config import settings
from app.core.security import sign_internal_payload, verify_stream_token
from app.inference.predictor import predict_window
from app.safety.kernel import evaluate_safety
from app.schemas.prediction import AffectStateEnum, SafetyStateEnum

ws_router = APIRouter()

WINDOW_SAMPLES = TARGET_SAMPLE_RATE  # 1.0 second at 16 kHz
HOP_SAMPLES = TARGET_SAMPLE_RATE // 2  # 0.5 second hop


async def _post_internal_event(session_id: str, payload: dict) -> None:
    """Best-effort internal callback to Laravel for persistence and Reverb broadcast."""
    body, signature = sign_internal_payload(payload)
    url = f"{settings.laravel_internal_url}/sessions/{session_id}/events"
    try:
        async with httpx.AsyncClient(timeout=3.0) as client:
            await client.post(
                url,
                content=body,
                headers={
                    "Content-Type": "application/json",
                    "X-Internal-Signature": signature,
                },
            )
    except Exception:
        # In local/unit test mode Laravel may not be running; fail-closed state is still returned on WS
        pass


@ws_router.websocket("/ws/v1/sessions/{session_id}")
async def stream_session_audio(
    websocket: WebSocket,
    session_id: str,
    token: str = Query(...),
) -> None:
    try:
        verify_stream_token(token, expected_session_id=session_id)
    except Exception:
        await websocket.close(code=4401)
        return

    await websocket.accept()

    buffer = np.array([], dtype=np.float32)
    expected_sequence = 1
    total_samples_received = 0
    current_safety = SafetyStateEnum.NORMAL
    latched = False

    try:
        while True:
            message = await websocket.receive()
            if message["type"] == "websocket.disconnect":
                break

            if "text" in message and message["text"]:
                meta = json.loads(message["text"])
                seq = meta.get("sequence")
                if seq is not None and seq != expected_sequence:
                    # Missing or out-of-order chunk -> fail closed
                    fail_safety = evaluate_safety(
                        current_state=current_safety,
                        distress_latched=True,
                        arousal=0.0,
                        valence=0.0,
                        predicted_state=AffectStateEnum.UNAVAILABLE,
                        confidence=0.0,
                        stream_error=True,
                    )
                    error_event = {
                        "event": "safety.fail_closed",
                        "session_id": session_id,
                        "reason": f"Out-of-order or missing chunk: expected {expected_sequence}, got {seq}",
                        "safety": fail_safety.model_dump(),
                    }
                    await _post_internal_event(session_id, error_event)
                    await websocket.send_json(error_event)
                    await websocket.close(code=1008)
                    return
                expected_sequence += 1
                continue

            raw_bytes = message.get("bytes")
            if not raw_bytes:
                continue

            chunk = pcm16_bytes_to_float32(raw_bytes)
            buffer = np.concatenate([buffer, chunk])
            total_samples_received += len(chunk)

            while len(buffer) >= WINDOW_SAMPLES:
                window_samples = buffer[:WINDOW_SAMPLES]
                end_ms = int(round(total_samples_received * 1000 / TARGET_SAMPLE_RATE))
                start_ms = max(0, end_ms - 1000)

                pred = predict_window(
                    session_id=session_id,
                    start_ms=start_ms,
                    end_ms=end_ms,
                    samples=window_samples,
                    current_safety_state=current_safety,
                    distress_latched=latched,
                )
                current_safety = pred.safety.state
                latched = pred.safety.latched

                event_payload = {
                    "event": "affect.prediction",
                    "sequence": expected_sequence - 1,
                    "prediction": pred.model_dump(),
                }
                await _post_internal_event(session_id, event_payload)
                await websocket.send_json(event_payload)

                buffer = buffer[HOP_SAMPLES:]
    except WebSocketDisconnect:
        return
