# AI model licence register

The voice test downloads the models marked "In voice test"; none is approved for release yet. Complete and verify a row from the official source **before** integration.
"Listed" means the licence named by the project; it still has to be verified.

| Model | Purpose | Source | Licence | Commercial OK? | Status |
|---|---|---|---|---|---|
| Whisper tiny / base | Speech recognition | github.com/ggml-org/whisper.cpp | MIT (listed) | Verify | In voice test |
| Whisper base, Bangla (converted to 8-bit) | Bangla speech recognition | huggingface.co/nowrin76/whisper-base-bn | MIT (listed) | Verify | In use for testing |
| Whisper small | Speech recognition | github.com/ggml-org/whisper.cpp | MIT (listed) | Verify | Candidate |
| Android speech recognizer | Speech recognition | Installed on the phone; may send audio to Google | Phone vendor's terms | Not redistributed | In voice test |
| Silero VAD v6.2.0 (whisper.cpp format) | Tells a voice from other sounds | huggingface.co/ggml-org/whisper-vad, from github.com/snakers4/silero-vad | MIT (listed) | Verify | In use for testing |
| ML Kit translation | Translation | developers.google.com/ml-kit | Proprietary SDK, free | Verify the terms before release | In voice test |
| OPUS-MT Bangla/English | Translation | github.com/Helsinki-NLP/Opus-MT | Verify per model | Verify | Alternative |
| Android system voices | Voice output | Installed on the phone | Phone vendor's terms | Not redistributed | In voice test |
| NLLB-200 | Translation | ai.meta.com | CC-BY-NC 4.0 | **No** | Not a default |
