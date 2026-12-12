import csv
from pathlib import Path
import numpy as np

from app.audio.telephone import simulate_telephone_channel
from scripts.generate_sample_wav import write_synthetic_wav


PROFILES = {
    "calm": (185.0, 0.07, 0.0, 0.20, 0.35),
    "stressed": (330.0, 0.20, 3.0, 0.52, -0.32),
    "angry": (710.0, 0.32, 5.0, 0.72, -0.52),
    "distressed": (910.0, 0.44, 8.0, 0.86, -0.68),
}


def generate_roleplay_dataset(base_dir: Path) -> int:
    audio_dir = base_dir / "audio"
    audio_dir.mkdir(parents=True, exist_ok=True)
    rows = []
    idx = 1

    # 20 speakers x 3 scripts x 4 matched-text affect variations = 240 utterances
    for spk_num in range(1, 21):
        speaker_id = f"spk_{spk_num:02d}"
        for script_num in range(1, 4):
            script_id = f"script_{((spk_num + script_num) % 10) + 1:02d}"
            for label, (freq, amp, trem, arousal, valence) in PROFILES.items():
                utt_id = f"rp_{idx:04d}"
                rel_path = f"audio/{utt_id}.wav"
                wav_path = base_dir / rel_path

                # Slight speaker-dependent pitch variation
                spk_freq = freq + (spk_num - 10) * 3.5
                write_synthetic_wav(
                    wav_path,
                    freq_hz=spk_freq,
                    duration_sec=2.0,
                    sample_rate=16000,
                    amp=amp,
                    tremolo_hz=trem,
                )

                # Apply 8 kHz telephony simulation to every 3rd utterance for codec robustness
                if idx % 3 == 0:
                    import soundfile as sf

                    samples, sr = sf.read(str(wav_path), dtype="float32")
                    telephony = simulate_telephone_channel(samples, sample_rate=sr, snr_db=20.0)
                    sf.write(str(wav_path), telephony, 16000, subtype="PCM_16")

                rows.append(
                    {
                        "utterance_id": utt_id,
                        "speaker_id": speaker_id,
                        "wav_path": rel_path,
                        "language": "en-IN",
                        "arousal": f"{arousal:.2f}",
                        "valence": f"{valence:.2f}",
                        "label": label,
                        "script_id": script_id,
                        "annotator_1": label,
                        "annotator_2": label,
                        "annotator_3": label,
                    }
                )
                idx += 1

    labels_csv = base_dir / "labels.csv"
    fieldnames = [
        "utterance_id",
        "speaker_id",
        "wav_path",
        "language",
        "arousal",
        "valence",
        "label",
        "script_id",
        "annotator_1",
        "annotator_2",
        "annotator_3",
    ]
    with labels_csv.open("w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)

    return len(rows)


if __name__ == "__main__":
    roleplay_dir = Path(__file__).resolve().parents[1] / "datasets" / "roleplay_en_in"
    count = generate_roleplay_dataset(roleplay_dir)
    print(f"Generated {count} synthetic en-IN role-play + matched-text WAVs in {roleplay_dir}")
