import io
from dataclasses import dataclass
from typing import List, Tuple
import numpy as np
import soundfile as sf
from scipy.signal import resample_poly
from math import gcd


SUPPORTED_SAMPLE_RATES = {8000, 16000}
TARGET_SAMPLE_RATE = 16000
WINDOW_MS = 1000
HOP_MS = 500


@dataclass
class AudioWindow:
    start_ms: int
    end_ms: int
    samples: np.ndarray


def load_wav_bytes(data: bytes) -> Tuple[np.ndarray, int, int]:
    """Load WAV bytes, convert to mono float32, and validate sample rate."""
    try:
        samples, sample_rate = sf.read(io.BytesIO(data), dtype="float32", always_2d=True)
    except Exception as exc:
        raise ValueError(f"Invalid WAV audio payload: {exc}") from exc

    channels = samples.shape[1]
    if channels not in (1, 2):
        raise ValueError(f"Unsupported channel count: {channels}")

    mono = samples.mean(axis=1) if channels > 1 else samples[:, 0]

    if sample_rate not in SUPPORTED_SAMPLE_RATES:
        raise ValueError(
            f"Unsupported sample rate {sample_rate} Hz. Supported: {sorted(SUPPORTED_SAMPLE_RATES)}"
        )

    if len(mono) == 0:
        raise ValueError("Audio file contains zero samples.")

    return mono.astype(np.float32), sample_rate, channels


def resample_to_16khz(samples: np.ndarray, orig_sr: int) -> np.ndarray:
    """Resample audio from 8 kHz (or other supported rate) to 16 kHz."""
    if orig_sr == TARGET_SAMPLE_RATE:
        return samples
    factor = gcd(orig_sr, TARGET_SAMPLE_RATE)
    up = TARGET_SAMPLE_RATE // factor
    down = orig_sr // factor
    return resample_poly(samples, up, down).astype(np.float32)


def generate_windows(
    samples: np.ndarray,
    sample_rate: int = TARGET_SAMPLE_RATE,
    window_ms: int = WINDOW_MS,
    hop_ms: int = HOP_MS,
) -> List[AudioWindow]:
    """Slice 16 kHz mono audio into 1-second windows with 500 ms hop."""
    window_samples = int(sample_rate * window_ms / 1000)
    hop_samples = int(sample_rate * hop_ms / 1000)

    if len(samples) < window_samples:
        padded = np.pad(samples, (0, window_samples - len(samples)), mode="constant")
        return [AudioWindow(start_ms=0, end_ms=window_ms, samples=padded)]

    windows: List[AudioWindow] = []
    start = 0
    while start + window_samples <= len(samples):
        end = start + window_samples
        start_ms = int(round(start * 1000 / sample_rate))
        end_ms = int(round(end * 1000 / sample_rate))
        windows.append(AudioWindow(start_ms=start_ms, end_ms=end_ms, samples=samples[start:end]))
        start += hop_samples

    return windows


def pcm16_bytes_to_float32(chunk: bytes) -> np.ndarray:
    """Convert signed 16-bit PCM mono bytes to normalized float32 [-1, 1]."""
    if len(chunk) == 0 or len(chunk) % 2 != 0:
        raise ValueError("PCM16 chunk must be non-empty and even byte length.")
    pcm = np.frombuffer(chunk, dtype="<i2")
    return (pcm.astype(np.float32) / 32768.0).clip(-1.0, 1.0)
