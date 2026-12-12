import csv
import hashlib
from pathlib import Path
from typing import Dict, List


CREMAD_MAP = {
    "NEU": ("calm", 0.22, 0.35),
    "SAD": ("stressed", 0.50, -0.35),
    "ANG": ("angry", 0.72, -0.55),
    "FEA": ("distressed", 0.84, -0.65),
}

RAVDESS_MAP = {
    "01": ("calm", 0.20, 0.30),
    "02": ("calm", 0.18, 0.40),
    "04": ("stressed", 0.48, -0.35),
    "05": ("angry", 0.74, -0.55),
    "06": ("distressed", 0.85, -0.65),
}


def assign_speaker_split(speaker_id: str) -> str:
    h = int(hashlib.md5(speaker_id.encode("utf-8")).hexdigest(), 16) % 100
    if h < 75:
        return "train"
    if h < 85:
        return "val"
    return "test"


def build_manifest(datasets_root: Path) -> List[Dict[str, str]]:
    rows: List[Dict[str, str]] = []

    cremad_dir = datasets_root / "cremad"
    for wav in sorted(cremad_dir.glob("*.wav")):
        parts = wav.stem.split("_")
        if len(parts) < 4:
            continue
        actor_id, sentence, emo, _ = parts[0], parts[1], parts[2], parts[3]
        if emo not in CREMAD_MAP:
            continue
        label, arousal, valence = CREMAD_MAP[emo]
        speaker_id = f"cremad_{actor_id}"
        rows.append(
            {
                "utterance_id": f"cremad_{wav.stem}",
                "dataset": "cremad",
                "speaker_id": speaker_id,
                "wav_path": str(wav.relative_to(datasets_root)),
                "language": "en-US",
                "arousal": f"{arousal:.2f}",
                "valence": f"{valence:.2f}",
                "label": label,
                "split": assign_speaker_split(speaker_id),
                "script_id": f"cremad_{sentence}",
            }
        )

    ravdess_dir = datasets_root / "ravdess"
    for wav in sorted(ravdess_dir.rglob("*.wav")):
        parts = wav.stem.split("-")
        if len(parts) != 7:
            continue
        emo, statement, actor = parts[2], parts[4], parts[6]
        if emo not in RAVDESS_MAP:
            continue
        label, arousal, valence = RAVDESS_MAP[emo]
        speaker_id = f"ravdess_{actor}"
        rows.append(
            {
                "utterance_id": f"ravdess_{wav.stem}",
                "dataset": "ravdess",
                "speaker_id": speaker_id,
                "wav_path": str(wav.relative_to(datasets_root)),
                "language": "en-US",
                "arousal": f"{arousal:.2f}",
                "valence": f"{valence:.2f}",
                "label": label,
                "split": assign_speaker_split(speaker_id),
                "script_id": f"ravdess_{statement}",
            }
        )

    roleplay_csv = datasets_root / "roleplay_en_in" / "labels.csv"
    if roleplay_csv.exists():
        with roleplay_csv.open("r", encoding="utf-8") as rf:
            for r in csv.DictReader(rf):
                speaker_id = f"roleplay_{r['speaker_id']}"
                rows.append(
                    {
                        "utterance_id": r["utterance_id"],
                        "dataset": "roleplay_en_in",
                        "speaker_id": speaker_id,
                        "wav_path": f"roleplay_en_in/{r['wav_path']}",
                        "language": r.get("language", "en-IN"),
                        "arousal": r["arousal"],
                        "valence": r["valence"],
                        "label": r["label"],
                        "split": assign_speaker_split(speaker_id),
                        "script_id": f"roleplay_{r['script_id']}",
                    }
                )

    out_csv = datasets_root / "manifest.csv"
    fieldnames = [
        "utterance_id",
        "dataset",
        "speaker_id",
        "wav_path",
        "language",
        "arousal",
        "valence",
        "label",
        "split",
        "script_id",
    ]
    with out_csv.open("w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)

    return rows


if __name__ == "__main__":
    root = Path(__file__).resolve().parents[1] / "datasets"
    result = build_manifest(root)
    print(f"Built manifest.csv with {len(result)} speaker-disjoint utterances in {root}")
