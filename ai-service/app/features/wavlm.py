from typing import Optional
import numpy as np


class WavLMEncoder:
    """Lazy-loading WavLM-Base+ speech representation extractor."""

    def __init__(self, model_name: str = "microsoft/wavlm-base-plus") -> None:
        self.model_name = model_name
        self._processor = None
        self._model = None

    def is_loaded(self) -> bool:
        return self._model is not None

    def load(self) -> None:
        if self._model is not None:
            return
        import torch  # noqa: F401
        from transformers import AutoFeatureExtractor, WavLMModel

        self._processor = AutoFeatureExtractor.from_pretrained(self.model_name)
        self._model = WavLMModel.from_pretrained(self.model_name)
        self._model.eval()

    def extract_embedding(self, samples: np.ndarray, sample_rate: int = 16000) -> Optional[np.ndarray]:
        """Return mean-pooled 768-dim WavLM-Base+ embedding for a 1-second window."""
        import torch

        if self._model is None:
            self.load()

        inputs = self._processor(samples, sampling_rate=sample_rate, return_tensors="pt", padding=True)
        with torch.no_grad():
            outputs = self._model(**inputs)
            pooled = outputs.last_hidden_state.mean(dim=1).squeeze(0)
        return pooled.cpu().numpy().astype(np.float32)
