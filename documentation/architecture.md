# Architecture

## Live mode (one phone, offline)

```
Mic ──► AudioSource ──► VAD ──► ASREngine ──► Translator ──► caption + SpeechSynthesizer ──► speaker
            ▲                                                              │
            └──────────── gated while processing/speaking ◄────────────────┘
```

The turn state machine (`mobile/src/services/turn/turnStateMachine.ts`) decides when mic frames
reach VAD/ASR. In the MVP the mic is gated outside `listening`, which prevents echo loops.

## Connected mode (two phones)

```
Phone A                         Backend (FastAPI)                  Phone B
POST /rooms ─────────────────►  room + token
                                room + token  ◄──────────────────  POST /rooms/{code}/join
WS /ws/rooms/{code} ◄──── SDP offer/answer, ICE ────►  WS /ws/rooms/{code}
        ═══════════ WebRTC data channel (direct, or via TURN) ═══════════
ASR → UtteranceMessage(text, bn) ─────────────────────────────────► MessageSequencer
                                                                    → Translator(bn→en) → TTS
```

- The backend only brokers signaling. It never sees audio or transcripts.
- Each receiver translates into its own language, so the sender doesn't need the other's model.
- `MessageSequencer` (`mobile/src/services/transport/messageSequencer.ts`) delivers final
  messages in order, once. `CallConnection` resends unconfirmed ones after a reconnection.

## Replaceable interfaces

Defined in `mobile/src/types/pipeline.ts`:

| Interface | First implementation (to confirm by benchmark) |
|---|---|
| `AudioSource` | Native mic module, 16 kHz mono PCM |
| `ASREngine` | whisper.rn (whisper.cpp) |
| `Translator` | ML Kit on-device; OPUS-MT as open-source alternative |
| `SpeechSynthesizer` | Android system TTS |
| `Transport` | react-native-webrtc data channel |

Swapping a model means writing a new class for one interface; UI and business logic don't change.

## Where code lives

- Business logic: pure TypeScript in `mobile/src/services`, unit tested without a device.
- Native bridges: `mobile` native modules (added when the Expo dev build is generated).
- Python in `ai-engine`: benchmarks, conversion, experiments. Not used for inference on the phone.
