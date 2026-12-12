from pathlib import Path
from app.audio.preprocessor import TARGET_SAMPLE_RATE, generate_windows, load_wav_bytes, resample_to_16khz
from app.inference.predictor import predict_window
from app.schemas.prediction import ActionEnum, AffectStateEnum, SafetyStateEnum


def test_synthetic_demo_wavs_cover_all_business_categories() -> None:
    samples_dir = Path(__file__).resolve().parents[2] / "storage" / "samples"
    expected = {
        "demo_calm_normal.wav": (AffectStateEnum.CALM, SafetyStateEnum.NORMAL, False),
        "demo_stressed_vulnerable.wav": (AffectStateEnum.STRESSED, SafetyStateEnum.VULNERABLE, False),
        "demo_angry_vulnerable.wav": (AffectStateEnum.ANGRY, SafetyStateEnum.VULNERABLE, False),
        "demo_distressed_panic_latch.wav": (AffectStateEnum.DISTRESSED, SafetyStateEnum.HUMAN_REVIEW, True),
        "demo_telephony_8k_distressed.wav": (AffectStateEnum.DISTRESSED, SafetyStateEnum.HUMAN_REVIEW, True),
    }

    for filename, (exp_affect, exp_safety, exp_latch) in expected.items():
        data = (samples_dir / filename).read_bytes()
        mono, sr, _ = load_wav_bytes(data)
        resampled = resample_to_16khz(mono, sr)
        windows = generate_windows(resampled, TARGET_SAMPLE_RATE)
        pred = predict_window("demo-session", windows[0].start_ms, windows[0].end_ms, windows[0].samples)
        assert pred.affect.state == exp_affect, f"{filename} got {pred.affect.state}"
        assert pred.safety.state == exp_safety, f"{filename} got {pred.safety.state}"
        assert pred.safety.latched is exp_latch, f"{filename} latch got {pred.safety.latched}"
        if exp_latch:
            assert ActionEnum.CONTINUE not in pred.safety.allowed_actions
