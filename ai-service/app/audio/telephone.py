import numpy as np
from scipy.signal import butter, filtfilt

from app.audio.preprocessor import resample_to_16khz


def simulate_telephone_channel(
    samples: np.ndarray,
    sample_rate: int = 16000,
    snr_db: float | None = 20.0,
) -> np.ndarray:
    """
    Simulate narrowband PSTN/VoIP telephone audio (300-3400 Hz bandpass + 8 kHz codec bottleneck).
    Used for robustness training and evaluation on Indian English telephony audio.
    """
    if len(samples) < 32:
        return samples.astype(np.float32)

    nyquist = 0.5 * sample_rate
    low = 300.0 / nyquist
    high = min(3400.0 / nyquist, 0.99)
    b, a = butter(4, [low, high], btype="band")
    filtered = filtfilt(b, a, samples).astype(np.float32)

    # Downsample to 8 kHz and back to 16 kHz to mimic narrowband codec
    step = max(1, sample_rate // 8000)
    down = filtered[::step]
    upsampled = resample_to_16khz(down, 8000)[: len(samples)]

    if snr_db is not None:
        sig_power = float(np.mean(np.square(upsampled))) + 1e-9
        noise_power = sig_power / (10 ** (snr_db / 10.0))
        rng = np.random.default_rng(seed=42)
        noise = rng.normal(0.0, np.sqrt(noise_power), size=len(upsampled)).astype(np.float32)
        upsampled = np.clip(upsampled + noise, -1.0, 1.0)

    return upsampled.astype(np.float32)
