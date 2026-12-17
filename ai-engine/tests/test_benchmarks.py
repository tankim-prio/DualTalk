import sys
from pathlib import Path

import jiwer

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "benchmarks"))

from eval_translation import score  # noqa: E402
from text_normalize import normalize  # noqa: E402


def test_bengali_digits_and_danda_are_normalized() -> None:
    assert normalize("আমার বয়স ২৫ বছর।", "bn") == "আমার বয়স 25 বছর"


def test_english_is_lowercased_and_punctuation_removed() -> None:
    assert normalize("Where do you LIVE?", "en") == "where do you live"


def test_bengali_is_not_case_folded_or_altered() -> None:
    assert normalize("কেমন আছেন", "bn") == "কেমন আছেন"


def test_normalized_wer_ignores_punctuation_only_differences() -> None:
    ref = normalize("আমি ভালো আছি।", "bn")
    hyp = normalize("আমি ভালো আছি", "bn")
    assert jiwer.wer(ref, hyp) == 0.0


def test_translation_score_perfect_match() -> None:
    result = score(["How are you?"], ["How are you?"])
    assert result["segments"] == 1
    assert result["bleu"] > 99
    assert result["chrf"] > 99
