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
