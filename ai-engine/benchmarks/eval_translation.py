"""Translation benchmark: BLEU and chrF for one engine's output.

Translate the source column with the candidate engine (ML Kit test app,
OPUS-MT, ...) and save its output in the hypothesis column, then run:

    python benchmarks/eval_translation.py --input results/mt_mlkit_bn_en.csv

Input CSV columns: source,reference,hypothesis
chrF is the more reliable score for Bengali; always add human review.
"""

import argparse
import csv
import json
from pathlib import Path

import sacrebleu


def score(references: list[str], hypotheses: list[str]) -> dict:
    return {
        "segments": len(hypotheses),
        "bleu": sacrebleu.corpus_bleu(hypotheses, [references]).score,
        "chrf": sacrebleu.corpus_chrf(hypotheses, [references]).score,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--input", type=Path, required=True)
    args = parser.parse_args()

    with args.input.open(encoding="utf-8") as f:
        rows = list(csv.DictReader(f))
    result = score([r["reference"] for r in rows], [r["hypothesis"] for r in rows])
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
