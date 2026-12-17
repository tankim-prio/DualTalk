# ai-engine

Python tools for the feasibility step and later model work. Nothing here runs on the phone.

| Folder | Purpose |
|---|---|
| `benchmarks/` | `eval_asr.py` (WER, CER, language-ID, real-time factor via whisper.cpp), `eval_translation.py` (BLEU, chrF), `text_normalize.py` |
| `datasets/` | `test_sentences.csv` to record. Audio files are git-ignored; record only with consent. |
| `speech-recognition/`, `voice-detection/`, `noise-reduction/`, `translation/`, `text-to-speech/` | Experiments per component |
| `optimization/`, `model-conversion/` | Quantization and format conversion |

```powershell
py -3.11 -m venv .venv
.venv\Scripts\python -m pip install -r requirements.txt
.venv\Scripts\python -m pytest
.venv\Scripts\python benchmarks\eval_asr.py --whisper-cli tools\whisper-cli.exe --model ..\models\ggml-base-q5_1.bin --dataset datasets\test_set.csv --out results\base_q5.json
```

`datasets/test_set.csv` columns: `audio,language,reference` (WAV paths relative to the CSV, 16 kHz mono).
