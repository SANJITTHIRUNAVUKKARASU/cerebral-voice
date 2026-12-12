from pathlib import Path
import numpy as np
import yaml

from app.audio.telephone import simulate_telephone_channel
from evaluation.metrics import (
    compute_ccc,
    compute_latency_summary,
    compute_mae,
    compute_matched_text_consistency,
)


def test_telephone_simulation_preserves_length_and_range() -> None:
    t = np.linspace(0, 1.0, 16000, endpoint=False)
    signal = (0.4 * np.sin(2 * np.pi * 440.0 * t)).astype(np.float32)
    telephony = simulate_telephone_channel(signal, sample_rate=16000, snr_db=20.0)
    assert len(telephony) == len(signal)
    assert float(np.max(np.abs(telephony))) <= 1.0


def test_evaluation_metrics() -> None:
    assert compute_mae([0.2, 0.8], [0.3, 0.7]) == pytest.approx(0.1) if "pytest" in globals() else abs(compute_mae([0.2, 0.8], [0.3, 0.7]) - 0.1) < 1e-6
    ccc = compute_ccc([0.1, 0.5, 0.9], [0.1, 0.5, 0.9])
    assert abs(ccc - 1.0) < 1e-6

    mt = compute_matched_text_consistency([0.2, 0.3], [0.7, 0.8])
    assert mt["mean_delta"] > 0.4
    assert mt["separation_rate"] == 1.0

    lat = compute_latency_summary([12.0, 18.0, 25.0, 40.0])
    assert lat["p50_ms"] > 0
    assert lat["p95_ms"] >= lat["p50_ms"]


def test_model_config_yaml_is_valid() -> None:
    cfg_path = Path(__file__).resolve().parent.parent / "app" / "models" / "config.yaml"
    data = yaml.safe_load(cfg_path.read_text(encoding="utf-8"))
    assert data["audio"]["sample_rate"] == 16000
    assert data["audio"]["window_ms"] == 1000
    assert data["audio"]["hop_ms"] == 500
    assert "calm" in data["model"]["classes"]
