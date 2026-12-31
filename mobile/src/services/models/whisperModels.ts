import type { ModelEntry } from './modelManifest';

type WhisperModel = Pick<ModelEntry, 'id' | 'file' | 'url' | 'size_bytes' | 'sha256'>;

const BASE = 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main';

/**
 * Still "candidate" in models/model-manifest.json; a unit test keeps both lists identical.
 * tiny and base recognize English and tell the two languages apart. They write Bangla in Latin
 * letters, so Bangla always goes to a model trained for it.
 */
export const WHISPER_MODELS = {
  tiny: {
    id: 'whisper-tiny-q5_1',
    file: 'ggml-tiny-q5_1.bin',
    url: `${BASE}/ggml-tiny-q5_1.bin`,
    size_bytes: 32152673,
    sha256: '818710568da3ca15689e31a743197b520007872ff9576237bda97bd1b469c3d7',
  },
  base: {
    id: 'whisper-base-q5_1',
    file: 'ggml-base-q5_1.bin',
    url: `${BASE}/ggml-base-q5_1.bin`,
    size_bytes: 59707625,
    sha256: '422f1ae452ade6f30a004d7e5c6a43195e4433bc370bf23fac9cc591f01a8898',
  },
  bangla: {
    id: 'whisper-base-bn-q8_0',
    file: 'ggml-base-bn-q8_0.bin',
    url: 'https://github.com/tankim-prio/DualTalk/releases/download/speech-models-v1/ggml-base-bn-q8_0.bin',
    size_bytes: 81768585,
    sha256: '52a456a37e99ea7aa7b44ec81bff024c8a468afb03978172cd3c500edc324129',
  },
  /** Tells a human voice from other sounds. */
  voice: {
    id: 'silero-vad-v6.2.0',
    file: 'ggml-silero-v6.2.0.bin',
    url: 'https://huggingface.co/ggml-org/whisper-vad/resolve/9ffd54a1e1ee413ddf265af9913beaf518d1639b/ggml-silero-v6.2.0.bin',
    size_bytes: 885098,
    sha256: '2aa269b785eeb53a82983a20501ddf7c1d9c48e33ab63a41391ac6c9f7fb6987',
  },
} satisfies Record<string, WhisperModel>;

export type WhisperModelName = keyof typeof WHISPER_MODELS;
/** The choice between faster and more exact. */
export type WhisperSize = Exclude<WhisperModelName, 'bangla' | 'voice'>;
