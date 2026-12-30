# Third-party notices

Direct dependencies. AI models are tracked in
[documentation/MODEL_LICENSE_REGISTER.md](documentation/MODEL_LICENSE_REGISTER.md).
A full audit including indirect dependencies is required before any public release.

| Component | Licence | Use |
|---|---|---|
| Expo SDK, Expo Router | MIT | App framework and navigation |
| React, React Native | MIT | User interface |
| React Native Gesture Handler, Reanimated, Worklets, Screens, Safe Area Context, Web | MIT | App framework |
| Expo Asset, Audio, File System, Speech, Keep Awake, Symbols, SQLite | MIT | Microphone, model files, voice output, screen, icons, settings and history |
| react-native-webrtc | MIT | Direct connection between two phones |
| WebRTC (inside react-native-webrtc) | BSD-3-Clause | Direct connection between two phones |
| Material Symbols (through Expo Symbols) | Apache-2.0 | Icons |
| expo-speech-recognition | MIT | The phone's own speech recognizer |
| whisper.rn (whisper.cpp) | MIT | Speech recognition on the phone |
| buffer | MIT | Needed by whisper.rn |
| Google ML Kit Translation 17.0.3 | Proprietary, free; ML Kit terms | Translation on the phone |
| TypeScript | Apache-2.0 | Development only |
| Jest, ESLint, test-renderer | MIT | Development only |
| FastAPI, Pydantic, pydantic-settings | MIT | Signaling server |
| Uvicorn, HTTPX | BSD-3-Clause | Server and server tests |
| pytest | MIT | Development only |
| jiwer, sacreBLEU | Apache-2.0 | Benchmarks, not shipped |
| NumPy | BSD-3-Clause | Benchmarks and model conversion, not shipped |
| safetensors | Apache-2.0 | Model conversion, not shipped |
