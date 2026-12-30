"""Turns the Bangla Whisper weights into one small file for whisper.cpp (8-bit).

Usage: python convert_bangla.py model.safetensors ggml-base-q5_1.bin output.bin

The header, sound filters and vocabulary come from the original base model, because the Bangla
model uses the same ones. The same input always gives the same bytes, so the checksum is fixed.
"""

import struct
import sys
from pathlib import Path

import numpy as np
from safetensors.numpy import load_file

F32, F16, Q8_0 = 0, 1, 8
FILE_TYPE_Q8_0 = 2007  # quantization version 2, file type 7
BLOCK = 32

RENAMES = [
    ("model.", ""),
    ("layers", "blocks"),
    ("fc1", "mlp.0"),
    ("fc2", "mlp.2"),
    ("final_layer_norm", "mlp_ln"),
    ("encoder_attn_layer_norm", "cross_attn_ln"),
    ("self_attn_layer_norm", "attn_ln"),
    ("encoder_attn", "cross_attn"),
    ("self_attn", "attn"),
    ("q_proj", "query"),
    ("k_proj", "key"),
    ("v_proj", "value"),
    ("out_proj", "out"),
    ("embed_tokens", "token_embedding"),
    ("encoder.layer_norm", "encoder.ln_post"),
    ("decoder.layer_norm", "decoder.ln"),
    ("embed_positions.weight", "positional_embedding"),
]


def ggml_name(name: str) -> str:
    for old, new in RENAMES:
        name = name.replace(old, new)
    return name


def quantize_q8_0(values: np.ndarray) -> bytes:
    """Blocks of 32 numbers: one 16-bit scale, then 32 signed bytes."""
    blocks = values.astype(np.float32).reshape(-1, BLOCK)
    scale = np.abs(blocks).max(axis=1) / 127
    inverse = np.where(scale > 0, 1 / np.where(scale > 0, scale, 1), 0)
    scaled = blocks * inverse[:, None]
    rounded = (np.sign(scaled) * np.floor(np.abs(scaled) + 0.5)).astype(np.int8)
    head = scale.astype(np.float16).reshape(-1, 1).view(np.uint8)
    return np.concatenate([head, rounded.view(np.uint8)], axis=1).tobytes()


def read_header(stock: bytes) -> tuple[list[int], int]:
    """Model numbers, and where the sound filters and vocabulary end."""
    numbers = list(struct.unpack("<11i", stock[4:48]))
    at = 48
    mels, bins = struct.unpack("<2i", stock[at : at + 8])
    at += 8 + 4 * mels * bins
    (words,) = struct.unpack("<i", stock[at : at + 4])
    at += 4
    for _ in range(words):
        (length,) = struct.unpack("<i", stock[at : at + 4])
        at += 4 + length
    return numbers, at


def convert(weights: Path, stock_file: Path, output: Path) -> None:
    stock = stock_file.read_bytes()
    numbers, end = read_header(stock)
    numbers[10] = FILE_TYPE_Q8_0
    with output.open("wb") as out:
        out.write(stock[:4] + struct.pack("<11i", *numbers) + stock[48:end])
        for original, tensor in load_file(weights).items():
            if original.startswith("proj_out"):
                continue  # Same numbers as the vocabulary table.
            name = ggml_name(original)
            values = tensor.astype(np.float32)
            if name in ("encoder.conv1.bias", "encoder.conv2.bias"):
                values = values.reshape(-1, 1)
            if values.ndim < 2 or name.endswith("bias") or name.endswith("positional_embedding"):
                kind, data = F32, values.tobytes()
            elif values.ndim == 2 and values.shape[1] % BLOCK == 0:
                kind, data = Q8_0, quantize_q8_0(values)
            else:
                kind, data = F16, values.astype(np.float16).tobytes()
            label = name.encode()
            out.write(struct.pack("<3i", values.ndim, len(label), kind))
            out.write(struct.pack(f"<{values.ndim}i", *values.shape[::-1]) + label + data)


if __name__ == "__main__":
    convert(*(Path(p) for p in sys.argv[1:4]))
