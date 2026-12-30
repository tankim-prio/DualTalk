import struct
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parents[1] / "model-conversion"))
from convert_bangla import ggml_name, quantize_q8_0


def test_names_match_whisper_cpp() -> None:
    assert ggml_name("model.encoder.layers.0.self_attn.q_proj.weight") == "encoder.blocks.0.attn.query.weight"
    assert ggml_name("model.decoder.layers.1.encoder_attn_layer_norm.bias") == "decoder.blocks.1.cross_attn_ln.bias"
    assert ggml_name("model.decoder.embed_positions.weight") == "decoder.positional_embedding"
    assert ggml_name("model.encoder.layer_norm.weight") == "encoder.ln_post.weight"


def test_eight_bit_values_stay_close() -> None:
    values = np.linspace(-1, 1, 32, dtype=np.float32)
    data = quantize_q8_0(values)
    assert len(data) == 34
    (scale,) = struct.unpack("<e", data[:2])
    assert np.allclose(np.frombuffer(data[2:], np.int8) * scale, values, atol=0.005)
    assert quantize_q8_0(np.zeros(32)) == bytes(34)
