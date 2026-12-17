# Project status

Status words: Completed, Tested, Partially implemented, Planned, Blocked, Deferred.

## Step 1: Foundation
| Item | Status |
|---|---|
| Repository, project rules, documentation | Completed |
| Pipeline interfaces, turn state machine, message ordering, manifest checks | Tested: Jest unit tests |
| Signaling server: guest rooms, signed tokens, WebSocket relay | Tested: Pytest; not deployed |
| Benchmark tools (WER, CER, speed, BLEU, chrF) | Partially implemented: scoring is unit-tested; the whisper.cpp runner has not been run |
| Home screen, English and Bangla | Partially implemented: placeholder, both modes marked as not ready |
| Cloud APK build | Planned: workflow written, first GitHub Actions run pending |

## Next: Step 2, feasibility on the phone
| Item | Status |
|---|---|
| Bangla and English speech recognition (Whisper tiny / base) | Planned |
| Bangla ↔ English translation on the phone | Planned |
| Offline Bangla and English system voices | Planned |
| End-to-end delay on the Mi A3 | Planned |

The full Live screen starts only after these results. See the delivery plan in `documentation/requirements.md`.

## Owner's test phone
Xiaomi Mi A3, Android 11, Snapdragon 665, 4 or 6 GB RAM (exact RAM to confirm).

## Not built yet
Speech recognition, translation, voice output, model downloads and calls between phones.
