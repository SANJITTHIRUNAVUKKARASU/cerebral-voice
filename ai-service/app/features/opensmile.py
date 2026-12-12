import numpy as np


class OpenSmileExtractor:
    """openSMILE eGeMAPSv02 acoustic feature extractor (88-dim)."""

    def __init__(self) -> None:
        self._smile = None

    def _ensure_loaded(self) -> None:
        if self._smile is not None:
            return
        import opensmile

        self._smile = opensmile.Smile(
            feature_set=opensmile.FeatureSet.eGeMAPSv02,
            feature_level=opensmile.FeatureLevel.Functionals,
        )

    def extract(self, samples: np.ndarray, sample_rate: int = 16000) -> np.ndarray:
        self._ensure_loaded()
        df = self._smile.process_signal(samples, sample_rate)
        return df.to_numpy(dtype=np.float32).flatten()
