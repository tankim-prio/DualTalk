"""ASR feasibility benchmark using the whisper.cpp command-line tool.

Runs one Whisper model over a set of recordings and reports WER, CER,
language-detection accuracy and real-time factor (RTF).

Usage:
    python benchmarks/eval_asr.py \
        --whisper-cli path/to/whisper-cli.exe \
        --model path/to/ggml-base-q5_1.bin \
        --dataset datasets/test_set.csv \
        --out results/asr_base_q5.json

Dataset CSV columns: audio,language,reference
  audio      path to a 16 kHz mono WAV file (relative to the CSV)
  language   bn or en
  reference  exact words spoken
"""

import argparse
import csv
import json
import platform
import re
import subprocess
import sys
import time
import wave
from pathlib import Path

import jiwer

sys.path.insert(0, str(Path(__file__).parent))
from text_normalize import NORMALIZER_VERSION, normalize  # noqa: E402

DETECTED = re.compile(r"auto-detected language:\s*(\w+)")


def wav_seconds(path: Path) -> float:
    with wave.open(str(path), "rb") as w:
        return w.getnframes() / float(w.getframerate())


def transcribe(cli: Path, model: Path, audio: Path, language: str, threads: int) -> tuple[str, str | None, float]:
    cmd = [str(cli), "-m", str(model), "-f", str(audio), "-l", language, "-t", str(threads), "-nt"]
    started = time.perf_counter()
    proc = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace", check=False)
    elapsed = time.perf_counter() - started
    if proc.returncode != 0:
        raise RuntimeError(f"whisper-cli failed on {audio}: {proc.stderr.strip()[-500:]}")
    match = DETECTED.search(proc.stderr)
    return proc.stdout.strip(), (match.group(1) if match else None), elapsed


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--whisper-cli", type=Path, required=True)
    parser.add_argument("--model", type=Path, required=True)
    parser.add_argument("--dataset", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--threads", type=int, default=4)
    parser.add_argument(
        "--auto-language",
        action="store_true",
        help="let Whisper detect the language instead of passing the known one",
    )
    args = parser.parse_args()

    with args.dataset.open(encoding="utf-8") as f:
        rows = list(csv.DictReader(f))

    items = []
    for row in rows:
        audio = (args.dataset.parent / row["audio"]).resolve()
        lang = row["language"].strip()
        hyp, detected, elapsed = transcribe(
            args.whisper_cli, args.model, audio, "auto" if args.auto_language else lang, args.threads
        )
        duration = wav_seconds(audio)
        ref_n, hyp_n = normalize(row["reference"], lang), normalize(hyp, lang)
        items.append(
            {
                "audio": row["audio"],
                "language": lang,
                "reference": row["reference"],
                "hypothesis": hyp,
                "detected_language": detected,
                "wer": jiwer.wer(ref_n, hyp_n) if ref_n else None,
                "cer": jiwer.cer(ref_n, hyp_n) if ref_n else None,
                "audio_seconds": round(duration, 3),
                "processing_seconds": round(elapsed, 3),
                "rtf": round(elapsed / duration, 3) if duration else None,
            }
        )
        print(f"{row['audio']}: WER={items[-1]['wer']} RTF={items[-1]['rtf']}", flush=True)

    summary = {}
    for lang in sorted({i["language"] for i in items}):
        group = [i for i in items if i["language"] == lang]
        refs = [normalize(i["reference"], lang) for i in group]
        hyps = [normalize(i["hypothesis"], lang) for i in group]
        detected = [i for i in group if i["detected_language"]]
        summary[lang] = {
            "utterances": len(group),
            "wer": jiwer.wer(refs, hyps),
            "cer": jiwer.cer(refs, hyps),
            "mean_rtf": sum(i["rtf"] for i in group) / len(group),
            "language_detection_accuracy": (
                sum(i["detected_language"] == lang for i in detected) / len(detected) if detected else None
            ),
        }

    report = {
        "model": args.model.name,
        "normalizer_version": NORMALIZER_VERSION,
        "auto_language": args.auto_language,
        "threads": args.threads,
        "machine": {"platform": platform.platform(), "processor": platform.processor()},
        "summary": summary,
        "items": items,
    }
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()
