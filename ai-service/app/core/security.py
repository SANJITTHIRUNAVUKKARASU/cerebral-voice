import hashlib
import hmac
import json
from typing import Any
import jwt
from fastapi import HTTPException, status

from app.core.config import settings


def verify_stream_token(token: str, expected_session_id: str) -> dict[str, Any]:
    """Verify a short-lived HS256 JWT stream token issued by Laravel."""
    try:
        payload = jwt.decode(
            token,
            settings.stream_token_secret,
            algorithms=["HS256"],
        )
    except jwt.PyJWTError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Invalid or expired stream token: {exc}",
        ) from exc

    if payload.get("session_id") != expected_session_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Stream token session_id mismatch.",
        )
    return payload


def sign_internal_payload(payload: dict[str, Any]) -> tuple[bytes, str]:
    """Serialize payload and compute HMAC-SHA256 signature for Laravel internal API."""
    body = json.dumps(payload, separators=(",", ":"), sort_keys=True).encode("utf-8")
    signature = hmac.new(
        settings.internal_api_secret.encode("utf-8"),
        body,
        hashlib.sha256,
    ).hexdigest()
    return body, signature
