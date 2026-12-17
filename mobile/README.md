# DualTalk mobile

React Native + TypeScript (Expo SDK 58, Expo Router). Routes live in `src/app/`.

| Path | Contents |
|---|---|
| `src/types/pipeline.ts` | `AudioSource`, `ASREngine`, `Translator`, `SpeechSynthesizer`, `Transport`, message schema |
| `src/services/turn/` | Live-mode turn state machine (mic gating) |
| `src/services/transport/` | Peer message validation, ordering, de-duplication |
| `src/services/models/` | Model manifest validation |
| `tests/` | Jest unit tests (no device needed) |

```powershell
npm install
npm test
npm run typecheck
npm run lint
```

Native modules (whisper.rn, WebRTC, audio) do not run in Expo Go. GitHub Actions builds
the APK; see `../documentation/BUILD.md`.
