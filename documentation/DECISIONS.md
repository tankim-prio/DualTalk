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

## 2026-12-24: The rest of the app built before the phone results
The owner asked for the complete app at once, so calls, history and settings were built as well. The engines stay
replaceable in case the phone results are poor.

- **Calls:** `react-native-webrtc` (MIT) carries text on an encrypted data channel. The phone that made the room makes
  every offer, and attempts are numbered so late signals are ignored. A sentence is kept until the other phone confirms
  it. Sentences do not expire, because the clocks of two phones may differ.
- **Language in calls:** each person chooses their language once. A known language is recognized better than a guessed one.
- **No QR code:** two people who are far apart cannot scan each other's screen, and it would need the camera permission.
- **No relay (TURN) yet:** it needs a server with a public address. Without it some mobile networks cannot connect.
- **Server:** Render's free plan. It sleeps after 15 minutes without use and needs about a minute to wake up.
- **Settings and history:** `expo-sqlite` (MIT). History is off until the user turns it on, holds text only, at most
  500 sentences. Android backup is off, so it never leaves the phone.

## 2026-12-24: Code review before the first phone test
- **Room noise:** the quietest moment of the last 3 seconds is taken as the room. The earlier slowly rising estimate
  needed up to 15 seconds beside a fan before it noticed that a person had stopped talking.
- The microphone waits until the app is visible, sentences are recognized one at a time, and a voice engine that never
  answers is given up on, so a conversation cannot get stuck.
- **Bangla accuracy is the largest open risk.** Even Whisper large-v3 without extra training has a 30% character error
  rate on Bangla FLEURS (BuzzASR/bengali model card); the app uses the far smaller base model. If the phone test
  confirms this, compare the phone's own recognizer and Bangla fine-tuned Whisper models.

## 2026-12-30: A separate Bangla speech model
The original Whisper base model writes Bangla in Latin letters, so its text cannot be translated. Measured on a PC with
20 Bangla recordings from FLEURS (long, read news sentences) and greedy decoding without retries:

| Model | Word errors | Character errors | Time per 14 s clip (i3-8100) |
|---|---|---|---|
| Original base (used before; 19 clips) | 112% | 98% | 3.0 s |
| Rakib/whisper-tiny-bn (16 clips) | 69% | 37% | 1.7 s |
| arun100/whisper-base-bn-6, 8-bit | 64% | 34% | 2.3 s |
| shhossain/whisper-base-bn, 8-bit | 62% | 32% | 2.3 s |
| **nowrin76/whisper-base-bn, 8-bit** | **53%** | **30%** | **2.3 s** |
| anuragshas/whisper-small-bn, 8-bit | 53% | 28% | 6.7 s |

- **Chosen:** nowrin76/whisper-base-bn (MIT) for Bangla. The original model stays for English (8% word errors on 8
  clips) and for telling the languages apart (27 of 27 right).
- Without a known language, Bangla needs both models one after the other. In calls the language is known, so one is enough.
- A shorter audio window (`audioCtx`) was faster but raised the errors from 62% to 76%, so it is not used.
- 53% is a clear improvement, **not yet good enough** for reliable conversations. Next: compare with the phone's own
  recognizer on the phone, and look for or train a better small Bangla model.
- WebRTC on Android closes the app when a connection helper has an empty user name. The server now leaves such fields
  out, and the app removes them as well.

## 2026-12-31: Fixes after a full review
- **App language is a setting,** with a switch on the first screen. Many phones in Bangladesh are set to English, so the
  first guess also uses the time zone (Asia/Dhaka means Bangla).
- **Leaving a conversation asks first,** for the phone's back button and the arrow. The red buttons still end at once.
- **One download per file for the whole app.** Another screen joins the running download instead of deleting it.
- **When the other person's words must be spoken after the 8 s wait,** the half-said sentence here is translated as it is
  instead of being thrown away.
- **test-renderer (MIT)** is now a direct development dependency. It was already installed through jest-expo and lets the
  conversation and call hooks be tested. It is not part of the app.
- node-forge, used only by build tools, was updated because of published weaknesses. The minimatch notices stay: they
  concern build tools only and the offered fix would downgrade Expo.

## 2026-12-31: A voice detector decides when someone speaks
Loudness alone could not tell a voice from noise. Measured on a PC by feeding the app's own sentence cutter with FLEURS
recordings (Bangla and English) and computer-made noise:

| Situation | Loudness only (28 clips): heard / still open 3 s after the end | Silero v6.2.0 (14 clips): heard / still open |
|---|---|---|
| Quiet room | 28 / 0 | 14 / 0 |
| Steady fan, normal voice | 28 / 0 | 14 / 0 |
| Steady fan, soft voice | 10 / 0 | 14 / 0 |
| Noise that rises and falls | 20 / 28 | 14 / 0 |
| 20 s of noise only (fan, street, rising and falling, claps, horn) | not measured | no false sentence |

- **Chosen:** Silero VAD (MIT, 0.9 MB) through whisper.rn, which already contains it, so there is no new library.
- The Bangla model writes endless "এবং এবং এবং" for sound without speech. The detector keeps such sound away from it, and
  text that repeats the same words five times in a row is dropped as well.
- A sentence ends after 1.2 s of quiet instead of 0.9 s. In the comparison at 0.9 s, 1 to 3 of 16 clips were cut in
  two; at 1.2 s, 1 of 16. Answers start 0.3 s later.
- **Still open:** other people talking nearby are voices too, so they are heard as well (all 16 clips stayed open or
  picked up the others). A phone's real microphone and speed have not been measured.
