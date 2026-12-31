import { installSpeech, isInstalling, missingBytes } from '@/services/models/modelInstaller';
import { WHISPER_MODELS } from '@/services/models/whisperModels';

const mockModels = () => Object.values(WHISPER_MODELS);
const mockFiles = new Map<string, number>();
const mockDownloads: { url: string; finish: () => void; progress: (bytes: number) => void }[] = [];
jest.mock('expo-file-system', () => {
  class File {
    uri: string;
    constructor(...parts: string[]) {
      this.uri = parts.join('/');
    }
    get exists() {
      return mockFiles.has(this.uri);
    }
    get size() {
      return mockFiles.get(this.uri) ?? 0;
    }
    delete() {
      mockFiles.delete(this.uri);
    }
    async move(target: File) {
      mockFiles.set(target.uri, this.size);
      mockFiles.delete(this.uri);
    }
    static createDownloadTask(url: string, target: File, options: { onProgress: (p: object) => void }) {
      return {
        downloadAsync: () =>
          new Promise<void>((resolve) => {
            const size = mockModels().find((m) => m.url === url)!.size_bytes;
            mockDownloads.push({
              url,
              progress: (bytesWritten) => options.onProgress({ bytesWritten }),
              finish: () => {
                mockFiles.set(target.uri, size);
                resolve();
              },
            });
          }),
      };
    }
  }
  return { File, Directory: class { create() {} }, Paths: { document: 'doc', cache: 'cache', availableDiskSpace: 1e12 } };
});
jest.mock('../modules/dualtalk-native', () => ({
  __esModule: true,
  default: {
    sha256: async (uri: string) => mockModels().find((m) => uri.includes(m.file))!.sha256,
  },
}));

const soon = () => new Promise((resolve) => setTimeout(resolve, 5));

it('joins a running download instead of starting it over', async () => {
  const first = jest.fn();
  const second = jest.fn();
  const one = installSpeech('base', first);
  await soon();
  expect(isInstalling('base')).toBe(true);
  const two = installSpeech('base', second); // The person opened another screen.
  await soon();
  expect(mockDownloads).toHaveLength(1);
  mockDownloads[0].progress(WHISPER_MODELS.base.size_bytes / 2);
  expect(first).toHaveBeenCalled();
  expect(second).toHaveBeenCalled();

  mockDownloads[0].finish();
  await soon();
  expect(mockDownloads.map((d) => d.url)).toEqual([WHISPER_MODELS.base.url, WHISPER_MODELS.bangla.url]);
  expect(isInstalling('base')).toBe(true);
  expect(isInstalling('tiny')).toBe(false); // Its own file was never asked for.
  expect(missingBytes('base')).toBe(WHISPER_MODELS.bangla.size_bytes + WHISPER_MODELS.voice.size_bytes);
  mockDownloads[1].finish();
  await soon();
  mockDownloads[2].finish();
  await Promise.all([one, two]);
  expect(isInstalling('base')).toBe(false);
  expect(Math.max(...second.mock.calls.map(([f]) => f as number))).toBeLessThanOrEqual(1);
});
