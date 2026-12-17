"""Text normalization applied to BOTH reference and hypothesis before WER/CER.

The spec (§12) asks that normalization be reported with results, so keep this
file small, deterministic and versioned.
"""

import re
import unicodedata

NORMALIZER_VERSION = "1"

BENGALI_DIGITS = str.maketrans("০১২৩৪৫৬৭৮৯", "0123456789")
# Danda/double danda plus common ASCII and Unicode punctuation.
PUNCTUATION = re.compile(r"[।॥\.,!?;:\"'“”‘’()\[\]{}\-–—…/\\]")
SPACES = re.compile(r"\s+")


def normalize(text: str, language: str) -> str:
    text = unicodedata.normalize("NFC", text)
    text = text.translate(BENGALI_DIGITS)
    text = PUNCTUATION.sub(" ", text)
    if language == "en":
        text = text.lower()
    return SPACES.sub(" ", text).strip()
