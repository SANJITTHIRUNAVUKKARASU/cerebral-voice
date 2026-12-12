import wave
from pathlib import Path
import numpy as np


def write_synthetic_wav(
    path: Path,
    freq_hz: float,
    duration_sec: float,
    sample_rate: int,
    amp: float,
    tremolo_hz: float = 0.0,
) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    t = np.linspace(0, duration_sec, int(sample_rate * duration_sec), endpoint=False)
    envelope = (1.0 + 0.35 * np.sin(2.0 * np.pi * tremolo_hz * t)) if tremolo_hz > 0 else 1.0
    wave_f = amp * envelope * np.sin(2.0 * np.pi * freq_hz * t)
    samples = (np.clip(wave_f, -1.0, 1.0) * 32767.0).astype(np.int16)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        wf.writeframes(samples.tobytes())


if __name__ == "__main__":
    samples_dir = Path(__file__).resolve().parents[2] / "storage" / "samples"
    # 1. Calm / NORMAL -> CONTINUE permitted
    write_synthetic_wav(samples_dir / "demo_calm_normal.wav", freq_hz=180.0, duration_sec=4.0, sample_rate=16000, amp=0.06)
    # 2. Stressed / VULNERABLE -> EMPATHISE / OFFER_RESTRUCTURING
    write_synthetic_wav(samples_dir / "demo_stressed_vulnerable.wav", freq_hz=320.0, duration_sec=4.0, sample_rate=16000, amp=0.21, tremolo_hz=3.0)
    # 3. Angry / VULNERABLE -> CONTINUE restricted
    write_synthetic_wav(samples_dir / "demo_angry_vulnerable.wav", freq_hz=720.0, duration_sec=4.0, sample_rate=16000, amp=0.33, tremolo_hz=5.0)
    # 4. Distressed / Panic / HUMAN_REVIEW + Distress Latch
    write_synthetic_wav(samples_dir / "demo_distressed_panic_latch.wav", freq_hz=920.0, duration_sec=4.0, sample_rate=16000, amp=0.45, tremolo_hz=8.0)
    # 5. Telephony 8 kHz Distressed -> Resampled to 16 kHz -> HUMAN_REVIEW + Distress Latch
    write_synthetic_wav(samples_dir / "demo_telephony_8k_distressed.wav", freq_hz=880.0, duration_sec=4.0, sample_rate=8000, amp=0.45, tremolo_hz=7.0)
    print(f"Generated 5 synthetic category WAVs in {samples_dir}")
