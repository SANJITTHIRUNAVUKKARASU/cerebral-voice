from typing import Tuple


def build_affect_gru_module():
    """Factory for AffectGRU PyTorch module (imported lazily so CPU-light envs work)."""
    import torch
    import torch.nn as nn

    class AffectGRU(nn.Module):
        def __init__(
            self,
            input_dim: int = 856,  # 768 WavLM + 88 eGeMAPS
            hidden_dim: int = 128,
            num_classes: int = 4,
        ) -> None:
            super().__init__()
            self.proj = nn.Linear(input_dim, hidden_dim)
            self.gru = nn.GRU(hidden_dim, hidden_dim, batch_first=True, num_layers=1)
            self.arousal_head = nn.Sequential(nn.Linear(hidden_dim, 1), nn.Sigmoid())
            self.valence_head = nn.Sequential(nn.Linear(hidden_dim, 1), nn.Tanh())
            self.class_head = nn.Linear(hidden_dim, num_classes)

        def forward(self, x: torch.Tensor) -> Tuple[torch.Tensor, torch.Tensor, torch.Tensor]:
            h = torch.relu(self.proj(x))
            out, _ = self.gru(h)
            last = out[:, -1, :]
            return self.arousal_head(last), self.valence_head(last), self.class_head(last)

    return AffectGRU
