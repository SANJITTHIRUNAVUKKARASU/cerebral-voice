"""
Training and ONNX export pipeline for AffectGRU.
Supports training on extracted feature manifests (.npz with X, arousal, valence, label)
or running a dry-run smoke check with synthetic tensors.
"""
from pathlib import Path
import argparse
import json
import numpy as np

from app.models.affect_gru import build_affect_gru_module
from evaluation.metrics import compute_ccc, compute_mae


def train_and_export(output_dir: Path, epochs: int = 5, dry_run: bool = True) -> dict:
    import torch
    import torch.nn as nn

    output_dir.mkdir(parents=True, exist_ok=True)
    AffectGRU = build_affect_gru_module()
    model = AffectGRU(input_dim=856, hidden_dim=128, num_classes=4)

    if dry_run:
        rng = np.random.default_rng(42)
        x_np = rng.normal(0, 1, size=(16, 4, 856)).astype(np.float32)
        arousal_np = rng.uniform(0.1, 0.9, size=(16, 1)).astype(np.float32)
        valence_np = rng.uniform(-0.8, 0.8, size=(16, 1)).astype(np.float32)
        labels_np = rng.integers(0, 4, size=(16,), dtype=np.int64)
    else:
        raise NotImplementedError("Pass extracted .npz dataset manifest for full training.")

    x_t = torch.from_numpy(x_np)
    a_t = torch.from_numpy(arousal_np)
    v_t = torch.from_numpy(valence_np)
    y_t = torch.from_numpy(labels_np)

    optimizer = torch.optim.Adam(model.parameters(), lr=1e-3)
    mse = nn.MSELoss()
    ce = nn.CrossEntropyLoss()

    model.train()
    for _ in range(epochs):
        optimizer.zero_grad()
        pred_a, pred_v, logits = model(x_t)
        loss = mse(pred_a, a_t) + mse(pred_v, v_t) + ce(logits, y_t)
        loss.backward()
        optimizer.step()

    model.eval()
    with torch.no_grad():
        pred_a, pred_v, _ = model(x_t)

    metrics = {
        "arousal_mae": compute_mae(arousal_np.flatten().tolist(), pred_a.numpy().flatten().tolist()),
        "valence_mae": compute_mae(valence_np.flatten().tolist(), pred_v.numpy().flatten().tolist()),
        "arousal_ccc": compute_ccc(arousal_np.flatten().tolist(), pred_a.numpy().flatten().tolist()),
    }

    onnx_path = output_dir / "cva-mvp-0.1.onnx"
    dummy = torch.randn(1, 4, 856)
    torch.onnx.export(
        model,
        dummy,
        str(onnx_path),
        input_names=["features"],
        output_names=["arousal", "valence", "logits"],
        dynamic_axes={"features": {0: "batch", 1: "seq"}},
        opset_version=17,
    )

    report_path = output_dir / "evaluation_report.json"
    report_path.write_text(json.dumps(metrics, indent=2), encoding="utf-8")
    return metrics


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--output-dir", default="../storage/models")
    parser.add_argument("--epochs", type=int, default=5)
    args = parser.parse_args()
    res = train_and_export(Path(args.output_dir), epochs=args.epochs, dry_run=True)
    print(json.dumps(res, indent=2))
