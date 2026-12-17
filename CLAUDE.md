# CLAUDE.md — Permanent project requirements for DualTalk

Read this file and `PROJECT_STATUS.md` at the start of every session. The owner's full specification is
"DualTalk Master Requirements & Engineering Blueprint v1.0", condensed in `documentation/requirements.md`.

## 1. What we are building
- **DualTalk**: real-time two-way voice translation, Bangla ↔ English, with the AI running on the phone.
- **Live Conversation:** one phone, offline, no account. **Connected Call:** two phones, room code.
- **Application ID:** `io.github.tankimprio.dualtalk`. Never change it after a Play Store release. DualTalk is
  separate from Vokal TTS and Voice Studio: no shared code dependency, data, signing key or ID.
- React Native + TypeScript (Expo) app, Python backend and benchmarks. **No Flutter/Dart.** Android first.

## 2. Owner, environment and working rules
- Owner: beginner developer. Reply in simple Bangla, step by step, with direct links. Code and docs in English;
  `documentation/BUILD.md` is in Bangla for the owner.
- Ask the owner before starting each delivery step and before anything outward-facing.
- Owner PC: Windows 10, Intel i3 8th gen, 8 GB RAM, HDD, no GPU. Never require Android Studio, an emulator or a
  heavy local setup. **APKs are built on GitHub Actions.**
- Owner's test phone: Xiaomi Mi A3, Android 11, Snapdragon 665, 4 or 6 GB RAM. Models must be small.

## 3. Budget: $0 (hard constraint)
No paid APIs, servers, GPUs, subscriptions or billable overages. No mandatory Colab/Kaggle and no model training.
Record each dependency's licence in `THIRD_PARTY_NOTICES.md` and each model's in
`documentation/MODEL_LICENSE_REGISTER.md` before it is integrated.

## 4. Core rules
- Prove Bangla speech recognition, translation and TTS on the test phone **before** building the full UI.
- The microphone is gated while the phone speaks. Release it on stop. No background recording.
- Unstable (partial) text never goes to TTS. No raw audio is stored or sent by default.
- The server only does rooms and signaling. It never receives audio or transcripts.
- Every engine sits behind an interface in `mobile/src/types/pipeline.ts`.

## 5. Honesty rules (no fake functionality)
Never show a tool, progress, score or result that is not real. Unbuilt parts say so. Benchmark numbers come only
from a real run and state device, model, dataset and date.
Status words: **Completed, Tested, Partially implemented, Planned, Blocked, Deferred.**

## 6. UI rules
- All UI text in `mobile/src/localization/strings.ts`, English AND Bangla. No hard-coded strings.
- 48 dp touch targets, screen-reader labels, never colour-only status, font scaling, light and dark.
- Teal = Live, blue = Connected.

## 7. Build and tests
- `.github/workflows/tests.yml`: backend, ai-engine and mobile tests. `android-build.yml`: APK.
- Add a test for every behaviour change. Never claim a build or test passed without a real run.
- Separate automated tests from tests on the owner's phone.

## 8. Session routine
1. Read this file and `PROJECT_STATUS.md`. Continue the first unfinished task; never replace working code.
2. Conventional Commits (`feat(audio): …`). After the first commit, work on `feat/…`, `fix/…`, `docs/…` branches
   and merge through pull requests. No internal planning labels such as "Phase N" anywhere in the repository.
3. Record decisions in `documentation/DECISIONS.md`; justify every new dependency.
4. Update `PROJECT_STATUS.md` with real results, blockers and owner actions before ending.
