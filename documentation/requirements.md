# DualTalk requirements

Condensed from *DualTalk Master Requirements & Engineering Blueprint v1.0* (16 Dec 2026).
Section numbers (§) match that document.

## §1 Vision and scope
- Two people who speak different languages talk, each hearing the other in their own language.
- First release: Bengali and English. **Android phones only, any size** (owner, 2026-12-24); iOS, tablets
  and PCs are out of scope for now.
- React Native + TypeScript app; Python for backend and AI experiments. **No Flutter/Dart.**
- No paid AI API, no mandatory Colab/Kaggle/GPU server, no new model training. Native libraries allowed.

## §2 Conversation modes
**A. Live Conversation (single device).** Phone sits between two people. Pick both languages, press
Start, then speech is translated automatically turn by turn. Speaker/headphone output, captions,
pause/resume/stop, replay, language swap. No account. Offline once models and voices are downloaded.
Fallback: push-to-talk and manual language selection.

**B. Connected Conversation (two devices).** Join by user ID, room code or QR; accept/reject calls.
The sender's phone turns speech into text and sends it over a secure channel; the receiver's phone
translates and speaks it. Receiver picks own language and output device. Mute, speaker, Bluetooth,
end call, reconnect, history, friends, block/report. Original audio only as a separate, consented
option. **MVP: guest room code only**; accounts and friends later.

## §3 Technology
- **Mobile:** React Native, TypeScript, Expo development build, Expo Router, Zustand, NativeWind,
  react-native-webrtc, SQLite, Expo SecureStore. Native C++/Kotlin/Swift for audio and inference.
- **Backend:** Python, FastAPI, Uvicorn, WebSocket signaling, SQLAlchemy, SQLite (dev) /
  PostgreSQL (prod), Pytest, Coturn. Server handles sessions, signaling, auth only, **no audio AI**.
- **AI/DSP:** whisper.cpp / whisper.rn, Silero VAD, WebRTC audio processing (AEC, NS, AGC),
  ML Kit on-device translation (first candidate, proprietary SDK), OPUS-MT if a suitable Bengali
  model and license exist, system TTS, ONNX Runtime where useful, NumPy for evaluation.
  NLLB-200 is research/non-commercial: not a default. Check every model's license,
  attribution, languages and redistribution rights before release.

## §4 Pipeline
Mic → PCM → noise suppression / echo cancellation / gain → VAD → chunked ASR → language detection →
stable phrase → translation → caption + TTS → speaker/headphone.

- Capture: mono 16 kHz PCM, small frames, bounded ring buffer, pre-roll so the first word is kept,
  never block the audio callback, resample once. Improve speech-to-noise ratio rather than gain.
  Mic level meter, clipping and silence detection.
- VAD: configurable start/end, silence threshold, hysteresis, min utterance, max segment.
- Short utterances can be mis-detected; keep the selected language pair and a manual override.
- Whisper is not truly streaming: overlapping chunks with a stable-prefix strategy. **Never send
  unstable partial text to TTS.**
- Translation: both directions; keep punctuation, negation, numbers, names, times. Optional small
  context window and personal dictionary. Repeat/confirm when uncertain. No fake probabilities.
- TTS: system voices first, check offline Bengali/English voices are installed; otherwise
  benchmark a local TTS. Adjustable speed, replay, user-chosen output route.
- Turn control: listening → processing → speaking → listening. **MVP gates the mic during TTS**
  so the app never translates itself. Barge-in with AEC later. Release mic on stop; no background
  recording.

## §5 Performance
- Goal (not a promise): translated audio starts 1–2 s after a short sentence ends.
- Example budget: audio 50 ms, end-of-speech 300 ms, ASR 600 ms, translation 250 ms,
  TTS start 300 ms = 1500 ms (network excluded).
- Techniques: INT8/INT4 quantization, warm-up, chunked ASR, async queues, stable phrase commit,
  bounded memory, privacy-aware translation cache (not persisted), hardware acceleration, cancel
  stale jobs, sequence numbers for ordering and de-duplication.
- Tiers: **Fast** = Whisper Tiny quantized, **Balanced** = Base, **Accuracy** = Small or benchmark
  winner. Recommend from a device benchmark; user can override. If targets fail on a low-end phone:
  trade-offs, other models, turn-based mode or local PC inference. Never a paid API.

## §6 Size, devices, accessibility
- Models are not bundled in the APK. Downloadable ASR models, language packs, TTS voices.
- Manifest: version, size, SHA-256, license, source, languages. HTTPS, checksum check, atomic
  install, retry/resume, delete/update, low-storage handling, clear message when offline pack missing.
- Targets: base app 30–60 MB, initial assets 100–250 MB, RAM 3 GB minimum, 4–6 GB recommended.
  Publish real measured sizes.
- Layout: 320–360 dp, 390–480 dp, 600+ dp tablets; portrait/landscape; safe areas; dynamic font;
  large touch targets; screen-reader labels; contrast; Bengali/English UI; light/dark; low motion.

## §7 Screens
Splash, Onboarding (3 steps, mic/privacy notice, skip), Language selection, Home (Live / Connected
cards, history, packs, settings), Live, Connect, Incoming call, Active call, History (opt-in),
Language packs, Audio settings, Performance settings, Profile, Privacy, Help, About.
Visual: dark navy or light neutral; **teal = Live, blue = Connected**; clear Bengali type; no heavy
animation.

## §8 Connected network
Sender mic → local ASR → text + language + utterance ID → encrypted WebRTC data channel → receiver
translation/TTS. FastAPI WebSocket signaling exchanges room membership, SDP and ICE. STUN/TURN.
WSS/HTTPS. Do not claim verified end-to-end security without implementation and audit.
Authenticated room members, short-lived tokens, secure TURN credentials, rate limits, room expiry,
replay/duplicate protection.

Message: `session_id, utterance_id, sequence, source_language, text, is_final, timestamp,
schema_version`. No raw audio by default. ACK, ordering, reconnect with backoff, bounded offline
queue, stale expiry, no duplicate speech. MVP: foreground calls only.

## §9 Security and privacy
Minimum permissions (mic at conversation start, internet, Bluetooth where required, notifications
for calls, camera only for QR). No location/SMS/call logs/mandatory contacts. Visible recording
state, no hidden capture, consent before capturing another person, no raw audio storage or upload
by default, opt-in history with delete/export, secrets in secure storage.
Release: unique package ID, signed APK/AAB, backed-up keystore, dependency/license audit, pinned
versions, malware scan, privacy policy, data-safety form. Never bypass Play Protect.

## §10 Smart features and failures
Smart turn/interruption detection, split screen, Banglish, context-aware translation, uncertainty
indication, manual correction, repeat last, speed, dictionary, text fallback, connection quality,
low-battery mode. Handle: no speech timeout, corrupt/failed model download, unsupported voice,
route disconnect, thermal throttling, resource cleanup. Warn for medical/legal use.

## §12 Testing
- AI: WER, CER (Bengali), BLEU, chrF, human review, language-ID accuracy, noise robustness.
  Names, negation, numbers, mixed language, accents, quiet/fast speech, long sentences.
  Consented/licensed data only; no train/test leakage.
- Performance: end-of-speech → first audio p50/p95, RTF, cold/warm start, RAM, CPU, battery,
  temperature, sizes, data, crash rate. Record device/OS/model/conditions. No invented scores.
- Scenarios: quiet, fan/traffic, crowd, echo, Bluetooth/wired/none, interruption, offline,
  bad network, reconnect, duplicates, denied permissions, missing model, low storage/battery,
  background/resume, language swap, phones/tablets, screen reader.
- Release only after severe crashes, privacy leaks, echo loops and core failures are fixed or documented.

## Delivery plan
| Step | Work | Status |
|---|---|---|
| 01 | Repository, foundation, cloud build | See PROJECT_STATUS.md |
| 02 | **Feasibility gate:** ASR, translation, TTS separately, then end-to-end on phone | Tools ready |
| 03 | Core UI, onboarding, language selection, accessibility | |
| 04 | Audio streaming, VAD, ring buffer, noise/echo, routing | |
| 05 | ASR, language ID, translator, TTS behind interfaces | Interfaces defined |
| 06 | Complete Live mode | Turn state machine done |
| 07 | Model downloads, checksums, offline packs | Manifest validation done |
| 08 | FastAPI signaling, guest rooms, secure WebSocket | Skeleton done |
| 09 | WebRTC data channel, two-device calls, STUN/TURN | Message sequencer done |
| 10 | Smart features, history, dictionary, Banglish | |
| 11 | Quantization and profiling | |
| 12 | Security, accessibility, device matrix, benchmark report | |
| 13 | Signed release, guide, licenses, demo, iOS where feasible | |

**MVP 1:** one Android phone, offline Bengali↔English with captions and voice.
**MVP 2:** two Android phones over a room code.
