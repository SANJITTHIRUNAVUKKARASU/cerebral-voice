import numpy as np


def _hz_to_mel(hz: np.ndarray | float) -> np.ndarray | float:
    return 2595.0 * np.log10(1.0 + np.asarray(hz) / 700.0)


def _mel_to_hz(mel: np.ndarray) -> np.ndarray:
    return 700.0 * (10.0 ** (mel / 2595.0) - 1.0)


def _build_mel_filterbank(sr: int = 16000, n_fft: int = 512, n_mels: int = 16) -> np.ndarray:
    low_mel = float(_hz_to_mel(60.0))
    high_mel = float(_hz_to_mel(min(7600.0, sr * 0.48)))
    mel_points = np.linspace(low_mel, high_mel, n_mels + 2)
    hz_points = _mel_to_hz(mel_points)
    bins = np.floor((n_fft + 1) * hz_points / sr).astype(int)
    bins = np.clip(bins, 0, n_fft // 2)

    fb = np.zeros((n_mels, n_fft // 2 + 1), dtype=np.float32)
    for m in range(1, n_mels + 1):
        f_left, f_center, f_right = bins[m - 1], bins[m], bins[m + 1]
        if f_center > f_left:
            fb[m - 1, f_left:f_center] = (np.arange(f_left, f_center) - f_left) / (f_center - f_left)
        if f_right > f_center:
            fb[m - 1, f_center:f_right] = (f_right - np.arange(f_center, f_right)) / (f_right - f_center)
    return fb


_MEL_FB_16K = _build_mel_filterbank(16000, 512, 16)
_HANN_512 = np.hanning(512).astype(np.float32)
_FREQS_512 = np.fft.rfftfreq(512, d=1.0 / 16000).astype(np.float32)


def _estimate_f0_and_harmonicity(frames: np.ndarray, sr: int = 16000) -> tuple[float, float, float, float]:
    """Vectorized batch FFT autocorrelation for F0 (Hz) stats and harmonicity across voiced frames."""
    min_lag = max(1, int(sr / 450))
    max_lag = min(frames.shape[1] - 1, int(sr / 75))
    if len(frames) == 0 or max_lag <= min_lag:
        return 0.0, 0.0, 0.0, 0.0

    energies = np.sum(frames ** 2, axis=1)
    valid = energies > 1e-6
    if not np.any(valid):
        return 0.0, 0.0, 0.0, 0.0

    vf = frames[valid]
    n_fft = 1024
    spec = np.fft.rfft(vf, n=n_fft, axis=1)
    ac = np.fft.irfft(spec * np.conj(spec), n=n_fft, axis=1)
    ac0 = np.maximum(ac[:, 0:1], 1e-9)
    seg = ac[:, min_lag : max_lag + 1] / ac0

    best_idx = np.argmax(seg, axis=1)
    peaks = seg[np.arange(len(seg)), best_idx]
    voiced = peaks >= 0.25
    harm_mean = float(np.mean(peaks))
    if not np.any(voiced):
        return 0.0, 0.0, 0.0, harm_mean

    f0s = float(sr) / (min_lag + best_idx[voiced]).astype(np.float32)
    return (
        float(np.median(f0s)),
        float(np.std(f0s)),
        float(np.percentile(f0s, 90)),
        harm_mean,
    )


def extract_rich_acoustic_features(samples: np.ndarray, sr: int = 16000) -> np.ndarray:
    """
    Extract a 38-dim acoustic, prosodic, pitch (F0), and log-Mel feature vector
    designed for both 8/16 kHz telephony/microphone speech and multi-corpus SER.
    """
    x = np.asarray(samples, dtype=np.float32)
    if len(x) == 0:
        return np.zeros(38, dtype=np.float32)

    # Remove DC offset common in consumer microphones
    x = x - float(np.mean(x))
    if len(x) < 512:
        x = np.pad(x, (0, 512 - len(x)))

    frame_len = 512
    hop = 256
    frames = np.lib.stride_tricks.sliding_window_view(x, frame_len)[::hop]
    rms_frames = np.sqrt(np.mean(frames ** 2, axis=1) + 1e-12)

    # Active speech mask (VAD proxy): frames above 25% of P95 RMS and noise floor
    rms_thresh = max(0.004, 0.25 * float(np.percentile(rms_frames, 95)))
    active_mask = rms_frames >= rms_thresh
    active_ratio = float(np.mean(active_mask))
    act_frames = frames[active_mask] if np.any(active_mask) else frames
    act_rms = rms_frames[active_mask] if np.any(active_mask) else rms_frames

    # 1. Log-RMS energy & dynamics (6 dims)
    log_rms = np.log1p(act_rms * 20.0)
    rms_mean = float(np.mean(log_rms))
    rms_std = float(np.std(log_rms))
    rms_p90 = float(np.percentile(log_rms, 90))
    dyn_range = float(np.percentile(log_rms, 90) - np.percentile(log_rms, 10))
    crest = float(np.max(np.abs(x)) / (float(np.mean(act_rms)) + 1e-6))

    # 2. Pitch F0 & harmonicity (4 dims)
    f0_med, f0_std, f0_p90, harmonicity = _estimate_f0_and_harmonicity(act_frames, sr=sr)

    # 3. ZCR & Spectral shape on active frames (8 dims)
    zcr_frames = np.mean(np.abs(np.diff(np.signbit(act_frames).astype(np.float32), axis=1)), axis=1)
    zcr_mean = float(np.mean(zcr_frames))
    zcr_std = float(np.std(zcr_frames))

    mag = np.abs(np.fft.rfft(act_frames * _HANN_512, axis=1)) + 1e-9
    mag_sum = np.sum(mag, axis=1, keepdims=True)
    probs = mag / mag_sum

    centroid = np.sum(probs * _FREQS_512, axis=1)
    spread = np.sqrt(np.sum(probs * ((_FREQS_512 - centroid[:, None]) ** 2), axis=1))
    cum_probs = np.cumsum(probs, axis=1)
    rolloff_idx = np.argmax(cum_probs >= 0.85, axis=1)
    rolloff = _FREQS_512[rolloff_idx]

    geo_mean = np.exp(np.mean(np.log(mag), axis=1))
    arith_mean = np.mean(mag, axis=1) + 1e-9
    flatness = float(np.mean(geo_mean / arith_mean))
    flux = np.mean(np.abs(np.diff(probs, axis=0)), axis=1) if len(probs) > 1 else np.array([0.0], dtype=np.float32)

    # 4. 16-band Log-Mel filterbank mean + 4 temporal delta stds (20 dims)
    power = mag ** 2
    mel_e = np.log1p(power @ _MEL_FB_16K.T)
    mel_mean = np.mean(mel_e, axis=0)
    if len(mel_e) > 1:
        mel_delta = np.std(np.diff(mel_e, axis=0), axis=0)
        mel_delta_summary = np.array(
            [
                float(np.mean(mel_delta[0:4])),
                float(np.mean(mel_delta[4:8])),
                float(np.mean(mel_delta[8:12])),
                float(np.mean(mel_delta[12:16])),
            ],
            dtype=np.float32,
        )
    else:
        mel_delta_summary = np.zeros(4, dtype=np.float32)

    scalar_feats = np.array(
        [
            rms_mean,
            rms_std,
            rms_p90,
            dyn_range,
            active_ratio,
            crest,
            f0_med / 200.0,
            f0_std / 100.0,
            f0_p90 / 250.0,
            harmonicity,
            zcr_mean,
            zcr_std,
            float(np.mean(centroid)) / 2000.0,
            float(np.std(centroid)) / 1000.0,
            float(np.mean(spread)) / 2000.0,
            float(np.mean(rolloff)) / 4000.0,
            flatness,
            float(np.mean(flux)),
        ],
        dtype=np.float32,
    )

    return np.concatenate([scalar_feats, mel_mean.astype(np.float32), mel_delta_summary])
