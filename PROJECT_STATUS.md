# Project status

Status words: Completed, Tested, Partially implemented, Planned, Blocked, Deferred.

## Step 1: Foundation
| Item | Status |
|---|---|
| Repository, project rules, documentation | Completed |
| Pipeline interfaces, turn state machine, message ordering, manifest checks | Tested: Jest unit tests |
| Signaling server: guest rooms, signed tokens, relay, limits against guessing and against filling the server | Tested: Pytest; `render.yaml` is ready; not deployed |
| Benchmark tools (WER, CER, speed, BLEU, chrF) | Partially implemented: scoring is unit-tested; the whisper.cpp runner has not been run |
| Home, history and settings screens, English and Bangla | Partially implemented: layout checked in a browser; not yet run on a phone |
| Cloud APK build | Tested: GitHub Actions builds the APK |

## Step 2: Feasibility on the phone (in progress)
| Item | Status |
|---|---|
| Voice test screen: microphone → text → translation → voice, with timings | Partially implemented: unit tests pass and the APK builds; not yet run on a phone |
| Together screen: hands-free, detects Bangla or English, finds the end of speech | Partially implemented: logic and the whole turn cycle unit-tested, layout checked in a browser at 360×760 and 320×568; not yet run on a phone |
| Calls between two phones with a room code | Partially implemented: connection and call logic unit-tested; two browser tabs connected through the local server, exchanged typed sentences and reconnected; speech, two phones and mobile data not tested |
| Bangla and English speech recognition (Whisper tiny / base, phone recognizer) | Bangla model added: 53% word errors on a PC (was 112%); English 8%. On the phone: not measured |
| Bangla ↔ English translation on the phone | Planned |
| Offline Bangla and English system voices | Planned |
| End-to-end delay on the Mi A3 | Planned |

The engines stay replaceable until these results are in. See the delivery plan in `documentation/requirements.md`.

## Owner's test phone
Xiaomi Mi A3, Android 11, Snapdragon 665, 4 or 6 GB RAM (exact RAM to confirm).

## Owner action
1. Install the test APK on the Mi A3, try Together, and share the results from the voice test.
2. Create a free Render account so the call server can run (steps in `infrastructure/deployment/README.md`).

## Not built yet
Live text while a person is still talking, calling by name, QR codes, the design's fonts, a relay for networks that
block direct calls, the release signing key and the Play Store listing.
