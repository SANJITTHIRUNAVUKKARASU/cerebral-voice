from enum import Enum
from typing import Dict, List, Optional
from pydantic import BaseModel, Field


class SafetyStateEnum(str, Enum):
    NORMAL = "NORMAL"
    VULNERABLE = "VULNERABLE"
    HUMAN_REVIEW = "HUMAN_REVIEW"


class ActionEnum(str, Enum):
    CONTINUE = "CONTINUE"
    EMPATHISE = "EMPATHISE"
    OFFER_RESTRUCTURING = "OFFER_RESTRUCTURING"
    HANDOFF = "HANDOFF"


class AffectStateEnum(str, Enum):
    CALM = "calm"
    STRESSED = "stressed"
    ANGRY = "angry"
    DISTRESSED = "distressed"
    UNAVAILABLE = "unavailable"


class WindowRange(BaseModel):
    start_ms: int = Field(ge=0)
    end_ms: int = Field(gt=0)


class AffectPayload(BaseModel):
    arousal: float = Field(ge=0.0, le=1.0)
    valence: float = Field(ge=-1.0, le=1.0)
    state: AffectStateEnum
    confidence: float = Field(ge=0.0, le=1.0)
    probabilities: Dict[str, float]


class SafetyPayload(BaseModel):
    state: SafetyStateEnum
    latched: bool
    allowed_actions: List[ActionEnum]
    reason: Optional[str] = None


class ModelInfo(BaseModel):
    version: str


class PredictionResponse(BaseModel):
    schema_version: str = "1.0"
    session_id: str
    window: WindowRange
    language: str = "en-IN"
    affect: AffectPayload
    safety: SafetyPayload
    model: ModelInfo


class AudioValidationResult(BaseModel):
    valid: bool
    sample_rate: int
    channels: int
    duration_ms: int
    window_count: int
    message: str


class SafetyEvaluateRequest(BaseModel):
    session_id: str
    current_state: SafetyStateEnum = SafetyStateEnum.NORMAL
    distress_latched: bool = False
    arousal: float = Field(ge=0.0, le=1.0)
    valence: float = Field(ge=-1.0, le=1.0)
    predicted_state: AffectStateEnum
    confidence: float = Field(ge=0.0, le=1.0)
    stream_error: bool = False
