import { requireNativeModule } from 'expo';

export interface DualTalkNativeModule {
  isLanguageReady(language: string): Promise<boolean>;
  /** Downloads about 30 MB from Google once; works offline afterwards. */
  downloadLanguage(language: string): Promise<void>;
  translate(text: string, source: string, target: string): Promise<string>;
  /** Lower-case hex checksum of a local file. */
  sha256(fileUri: string): Promise<string>;
}

export default requireNativeModule<DualTalkNativeModule>('DualTalkNative');
