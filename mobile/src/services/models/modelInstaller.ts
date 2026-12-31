import { Directory, File, Paths } from 'expo-file-system';

import nativeTools from '../../../modules/dualtalk-native';
import { WHISPER_MODELS, type WhisperModelName, type WhisperSize } from './whisperModels';

function modelFile(size: WhisperModelName): File {
  return new File(Paths.document, 'models', WHISPER_MODELS[size].file);
}

/** Address of an installed model, or null. Only verified files ever get this name. */
export function installedModel(size: WhisperModelName): string | null {
  const file = modelFile(size);
  return file.exists && file.size === WHISPER_MODELS[size].size_bytes ? file.uri : null;
}

export interface SpeechFiles {
  main: string;
  bangla: string;
  voice: string;
}

/** The files a conversation needs, or null while one is missing. */
export function installedSpeech(size: WhisperSize): SpeechFiles | null {
  const main = installedModel(size);
  const bangla = installedModel('bangla');
  const voice = installedModel('voice');
  return main && bangla && voice ? { main, bangla, voice } : null;
}

function missingModels(size: WhisperSize): WhisperModelName[] {
  return ([size, 'bangla', 'voice'] as const).filter((name) => !installedModel(name));
}

export function missingBytes(size: WhisperSize): number {
  return missingModels(size).reduce((sum, name) => sum + WHISPER_MODELS[name].size_bytes, 0);
}

/** Downloads what is missing, with one progress for all files together. */
export async function installSpeech(size: WhisperSize, onProgress: (fraction: number) => void): Promise<void> {
  const missing = missingModels(size);
  const total = missingBytes(size);
  let done = 0;
  for (const name of missing) {
    const bytes = WHISPER_MODELS[name].size_bytes;
    const before = done;
    await installModel(name, (fraction) => onProgress((before + fraction * bytes) / total));
    done += bytes;
  }
}

/** Frees the space; the model can be downloaded again. */
export function removeModel(size: WhisperModelName): void {
  const file = modelFile(size);
  if (file.exists) file.delete();
}

interface Download {
  listeners: Set<(fraction: number) => void>;
  result: Promise<string>;
}
const running = new Map<WhisperModelName, Download>();

/** True only when joining would start nothing new: the next missing file is already on its way. */
export function isInstalling(size: WhisperSize): boolean {
  const [next] = missingModels(size);
  return next !== undefined && running.has(next);
}

/** A second request for the same file joins the running download instead of starting over. */
function installModel(name: WhisperModelName, onProgress: (fraction: number) => void): Promise<string> {
  let job = running.get(name);
  if (!job) {
    const listeners: Download['listeners'] = new Set();
    const result = download(name, (fraction) => listeners.forEach((tell) => tell(fraction))).finally(() =>
      running.delete(name),
    );
    job = { listeners, result };
    running.set(name, job);
  }
  job.listeners.add(onProgress);
  return job.result;
}

/** Downloads to a temporary name, verifies the checksum, then moves the file into place. */
async function download(
  size: WhisperModelName,
  onProgress: (fraction: number) => void,
): Promise<string> {
  const model = WHISPER_MODELS[size];
  if (Paths.availableDiskSpace < model.size_bytes * 2) throw new Error('no-space');

  new Directory(Paths.document, 'models').create({ intermediates: true, idempotent: true });
  const partial = new File(Paths.cache, `${model.file}.part`);
  if (partial.exists) partial.delete();
  try {
    await File.createDownloadTask(model.url, partial, {
      onProgress: ({ bytesWritten }) => onProgress(Math.min(1, bytesWritten / model.size_bytes)),
    })
      .downloadAsync()
      .catch(() => {
        throw new Error('network');
      });
    if ((await nativeTools.sha256(partial.uri)) !== model.sha256) throw new Error('bad-file');
    const target = modelFile(size);
    if (target.exists) target.delete();
    await partial.move(target);
  } finally {
    const leftover = new File(Paths.cache, `${model.file}.part`);
    if (leftover.exists) leftover.delete();
  }
  return modelFile(size).uri;
}
