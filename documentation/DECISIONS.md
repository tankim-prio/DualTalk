# Decisions

## 2026-12-24: Same working model as the owner's other apps
DualTalk follows Vokal TTS and Voice Studio: `CLAUDE.md`, `PROJECT_STATUS.md`, honest status words, Conventional
Commits, pull requests, English and Bangla text, and APKs built on GitHub Actions instead of Android Studio.

## 2026-12-24: React Native stays
Vokal TTS and Voice Studio are native Kotlin. The DualTalk specification explicitly requires React Native +
TypeScript, so only the working model is copied, not the language.

## 2026-12-24: Application ID
`io.github.tankimprio.dualtalk`, matching the owner's other apps.

## 2026-12-24: The Android project is generated, not committed
`expo prebuild` creates `mobile/android` during the cloud build from `app.json` and `app.config.ts`. Only arm64-v8a
is built, which covers the test phone and keeps the build short.

## 2026-12-24: Test APK signing
Test builds use the public debug key of the React Native template, so they update each other but must not be
distributed. A private permanent key (GitHub secrets) comes before any release; switching needs one reinstall.

## 2026-12-24: Routes in `mobile/src/app`
The specification shows `mobile/app`. The current Expo template uses `src/app`, which Expo Router supports directly.

## 2026-12-24: Android phones only, picture-first design
The owner wants Android phones of any size and nothing else for now, with screens a small child can use. Live
transcript, translation next to it and spoken output are the core; typing is optional.

## 2026-12-24: Calls over the internet, by name, after room codes
The owner wants calls like a messaging app: choose a person and call over Wi-Fi or data. Room codes come first
because they need no account. Names need a free DualTalk ID, contacts and push notifications. No SMS login, because
it costs money.

## 2026-12-24: Voice test before the real screens
`/voice-test` compares Whisper base, Whisper tiny and the phone's own recognizer with real timings. ML Kit was
chosen for translation because it is free, small and supports Bangla. The phone's recognizer may send audio to
Google, so it is never the default and the screen says so before use.

- Translation and file checksums use a small Kotlin module in `mobile/modules/dualtalk-native`, not a third-party
  wrapper, so there is less code to trust.
- Speech models are downloaded over HTTPS and used only after their SHA-256 matches.
- `whisper.rn/index` is imported because the package does not export its bare name. `customConditions` is empty in
  `tsconfig.json` so TypeScript reads that package's published types instead of its source.
- `buffer` is a direct dependency because whisper.rn needs it and does not declare it.
- Background audio, storage and overlay permissions are switched off.

## 2026-12-24: Together screen started before the phone results
The owner approved going ahead. Only the home and Together screens were built, because they use the same replaceable
engines as the voice test. Other screens wait for the phone results.

- End of speech is found by loudness against the background noise, without another model. Silero VAD stays the
  alternative if noisy places need it.
- When Whisper names a language other than Bangla or English, the audio is transcribed again as Bangla, because it
  often takes Bangla for a neighbouring language.
- `expo-keep-awake` (MIT) keeps the screen on during a conversation. Pausing or leaving the app closes the microphone.
- The characters and flags are exported from the approved design; icons come from `expo-symbols`.
