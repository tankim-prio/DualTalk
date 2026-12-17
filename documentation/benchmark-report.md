# Benchmark report

No measurements yet. Fill this in during the feasibility step with real numbers only.

## Test conditions
| Field | Value |
|---|---|
| Device (model, RAM, chip, Android version) | |
| PC (for desktop runs) | Intel i3-8100, 8 GB RAM, HDD, no GPU |
| Dataset | `ai-engine/datasets/` — speakers, minutes, noise conditions |
| Normalizer version | |

## ASR (whisper.cpp)
| Model | Lang | WER | CER | Lang-ID acc. | RTF (PC) | RTF (phone) | Peak RAM |
|---|---|---|---|---|---|---|---|
| tiny q5_1 | bn | | | | | | |
| tiny q5_1 | en | | | | | | |
| base q5_1 | bn | | | | | | |
| base q5_1 | en | | | | | | |
| small q5_1 | bn | | | | | | |
| small q5_1 | en | | | | | | |

## Translation
| Engine | Direction | BLEU | chrF | Human rating (1–5) | Latency (phone) |
|---|---|---|---|---|---|
| ML Kit | bn→en | | | | |
| ML Kit | en→bn | | | | |
| OPUS-MT | bn→en | | | | |

## TTS
| Engine | Voice | Offline? | Start latency | Naturalness (1–5) |
|---|---|---|---|---|
| Android system | bn | | | |
| Android system | en | | | |

## End-to-end (short utterances, phone)
| Tier | p50 end-of-speech → first audio | p95 | Notes |
|---|---|---|---|

## Decision
Which models go into the Fast / Balanced / Accuracy tiers, and why.
