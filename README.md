# DualTalk

Real-time two-way voice translator for **বাংলা ↔ English**, running AI on the phone.

- **Live Conversation:** one phone between two people, works offline.
- **Connected Call:** two phones joined by a room code; each phone translates into its owner's language.
- No paid AI API, no cloud GPU, no model training.

> Early development: the features are built but **not yet proven on a real phone**. See [PROJECT_STATUS.md](PROJECT_STATUS.md)
> for the honest, current state.

## Repository layout

| Folder | What it holds |
|---|---|
| [`mobile/`](mobile/) | React Native + TypeScript app (Expo dev build, Expo Router). Together mode, calls, history and settings. |
| [`backend/`](backend/) | Python FastAPI signaling server: guest rooms, short-lived tokens, WebRTC signaling relay. No audio or AI on the server. |
| [`ai-engine/`](ai-engine/) | Python benchmark tools (WER/CER, BLEU/chrF, real-time factor) and test sentences. |
| [`models/`](models/) | `model-manifest.json`: every model's version, size, SHA-256, license and status. |
| [`infrastructure/`](infrastructure/) | Coturn (STUN/TURN) and deployment notes. |
| [`documentation/`](documentation/) | Requirements, architecture, security, API and benchmark report. |

## Build

GitHub Actions builds the APK in the cloud; no Android Studio needed. Steps (in Bangla):
[documentation/BUILD.md](documentation/BUILD.md).

## Run the tests locally (optional)

```powershell
# Backend
cd backend
py -3.11 -m venv .venv
.venv\Scripts\python -m pip install -r requirements.txt
.venv\Scripts\python -m pytest
.venv\Scripts\python -m uvicorn app.main:app --reload
```

```powershell
# Mobile (logic tests)
cd mobile
npm install
npm test
npm run typecheck
```

```powershell
# AI benchmarks
cd ai-engine
py -3.11 -m venv .venv
.venv\Scripts\python -m pip install -r requirements.txt
.venv\Scripts\python -m pytest
```

## Delivery plan

See [documentation/requirements.md](documentation/requirements.md#delivery-plan). MVP 1 is one Android phone
holding an offline Bengali↔English conversation with captions and voice output.

## License

Code: MIT (see [LICENSE](LICENSE)). Models and voices keep their own licenses, recorded in
[documentation/MODEL_LICENSE_REGISTER.md](documentation/MODEL_LICENSE_REGISTER.md).
