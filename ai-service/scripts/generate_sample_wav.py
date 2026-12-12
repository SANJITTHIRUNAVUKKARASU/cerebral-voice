import wave
from pathlib import Path
import numpy as np


def write_sine_wav(path: Path, freq_hz: float, duration_sec: float, sample_rate: int, amp: float = 0.25) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    t = np.linspace(0, duration_sec, int(sample_rate * duration_sec), endpoint=False)
    samples = (amp * np.sin(2.0 * np.pi * freq_hz * t) * 32767.0).astype(np.int16)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        wf.writeframes(samples.tobytes())


if __name__ == "__main__":
    samples_dir = Path(__file__).resolve().parents[2] / "storage" / "samples"
    write_sine_wav(samples_dir / "sample_16k_calm.wav", freq_hz=220.0, duration_sec=3.0, sample_rate=16000, amp=0.15)
    write_sine_wav(samples_dir / "sample_8k_telephony.wav", freq_hz=440.0, duration_sec=3.0, sample_rate=8000, amp=0.35)
    print(f"Generated sample WAVs in {samples_dir}")
