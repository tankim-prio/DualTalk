# Project status

Status words: Completed, Tested, Partially implemented, Planned, Blocked, Deferred.

## Step 1: Foundation
| Item | Status |
|---|---|
| Repository, project rules, documentation | Completed |
| Pipeline interfaces, turn state machine, message ordering, manifest checks | Tested: Jest unit tests |
| Signaling server: guest rooms, signed tokens, WebSocket relay | Tested: Pytest; not deployed |
| Benchmark tools (WER, CER, speed, BLEU, chrF) | Partially implemented: scoring is unit-tested; the whisper.cpp runner has not been run |
| Home screen, English and Bangla | Partially implemented: placeholder with a link to the voice test |
| Cloud APK build | Planned: workflow written, first GitHub Actions run pending |

## Step 2: Feasibility on the phone (in progress)
| Item | Status |
|---|---|
| Voice test screen: microphone → text → translation → voice, with timings | Partially implemented: unit tests, type check, lint and JavaScript bundle pass; the Kotlin module has not been compiled and nothing has run on a phone |
| Bangla and English speech recognition (Whisper tiny / base, phone recognizer) | Planned: measure with the voice test |
| Bangla ↔ English translation on the phone | Planned |
| Offline Bangla and English system voices | Planned |
| End-to-end delay on the Mi A3 | Planned |

The full Live screen starts only after these results. See the delivery plan in `documentation/requirements.md`.

## Owner's test phone
Xiaomi Mi A3, Android 11, Snapdragon 665, 4 or 6 GB RAM (exact RAM to confirm).

## Blocked
Cloud APK build: the GitHub repository `tankim-prio/DualTalk` is not reachable. The owner creates it and shares the link.

## Not built yet
The designed screens, automatic language detection, automatic end-of-speech for Whisper, and calls between phones.
