import type { ModelEntry } from './modelManifest';

type WhisperModel = Pick<ModelEntry, 'id' | 'file' | 'url' | 'size_bytes' | 'sha256'>;

const BASE = 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main';

/**
 * Models offered by the voice test only. They are still "candidate" in
 * models/model-manifest.json; a unit test keeps both lists identical.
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
} satisfies Record<string, WhisperModel>;

export type WhisperSize = keyof typeof WHISPER_MODELS;
