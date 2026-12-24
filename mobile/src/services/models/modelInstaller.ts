import { Directory, File, Paths } from 'expo-file-system';

import nativeTools from '../../../modules/dualtalk-native';
import { WHISPER_MODELS, type WhisperSize } from './whisperModels';

function modelFile(size: WhisperSize): File {
  return new File(Paths.document, 'models', WHISPER_MODELS[size].file);
}

/** Address of an installed model, or null. Only verified files ever get this name. */
export function installedModel(size: WhisperSize): string | null {
  const file = modelFile(size);
  return file.exists && file.size === WHISPER_MODELS[size].size_bytes ? file.uri : null;
}

/** Frees the space; the model can be downloaded again. */
export function removeModel(size: WhisperSize): void {
  const file = modelFile(size);
  if (file.exists) file.delete();
}

/** Downloads to a temporary name, verifies the checksum, then moves the file into place. */
export async function installModel(
  size: WhisperSize,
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
