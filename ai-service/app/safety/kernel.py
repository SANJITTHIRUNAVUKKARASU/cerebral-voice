from app.schemas.prediction import (
    ActionEnum,
    AffectStateEnum,
    SafetyPayload,
    SafetyStateEnum,
)


DISTRESS_AROUSAL_THRESHOLD = 0.75
HIGH_CONFIDENCE_THRESHOLD = 0.70


def evaluate_safety(
    current_state: SafetyStateEnum,
    distress_latched: bool,
    arousal: float,
    valence: float,
    predicted_state: AffectStateEnum,
    confidence: float,
    stream_error: bool = False,
) -> SafetyPayload:
    """
    Fail-closed borrower-protection safety kernel.
    - Once latched, Python cannot clear the latch (only authorized Laravel supervisor can).
    - Stream errors / AI unavailability fail closed into HUMAN_REVIEW and block CONTINUE.
    """
    if stream_error or predicted_state == AffectStateEnum.UNAVAILABLE:
        return SafetyPayload(
            state=SafetyStateEnum.HUMAN_REVIEW,
            latched=True,
            allowed_actions=[ActionEnum.EMPATHISE, ActionEnum.HANDOFF],
            reason="Fail-closed: audio stream interrupted or model unavailable.",
        )

    if distress_latched or current_state == SafetyStateEnum.HUMAN_REVIEW:
        return SafetyPayload(
            state=SafetyStateEnum.HUMAN_REVIEW,
            latched=True,
            allowed_actions=[
                ActionEnum.EMPATHISE,
                ActionEnum.OFFER_RESTRUCTURING,
                ActionEnum.HANDOFF,
            ],
            reason="Safety latch active; CONTINUE prohibited until authorized release.",
        )

    if (
        predicted_state == AffectStateEnum.DISTRESSED
        and confidence >= HIGH_CONFIDENCE_THRESHOLD
    ) or (arousal >= DISTRESS_AROUSAL_THRESHOLD and valence <= -0.35):
        return SafetyPayload(
            state=SafetyStateEnum.HUMAN_REVIEW,
            latched=True,
            allowed_actions=[
                ActionEnum.EMPATHISE,
                ActionEnum.OFFER_RESTRUCTURING,
                ActionEnum.HANDOFF,
            ],
            reason="Elevated vocal distress detected; distress latch engaged.",
        )

    if (
        predicted_state in (AffectStateEnum.STRESSED, AffectStateEnum.ANGRY)
        or arousal >= 0.60
        or current_state == SafetyStateEnum.VULNERABLE
    ):
        return SafetyPayload(
            state=SafetyStateEnum.VULNERABLE,
            latched=False,
            allowed_actions=[
                ActionEnum.EMPATHISE,
                ActionEnum.OFFER_RESTRUCTURING,
                ActionEnum.HANDOFF,
            ],
            reason="Elevated vocal stress detected; adverse continuation restricted.",
        )

    return SafetyPayload(
        state=SafetyStateEnum.NORMAL,
        latched=False,
        allowed_actions=[ActionEnum.CONTINUE, ActionEnum.EMPATHISE],
        reason="Within normal affect bounds.",
    )
