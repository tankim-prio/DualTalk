import { downloadableModels, validateModelEntry, type ModelEntry } from '@/services/models/modelManifest';

const good: ModelEntry = {
  id: 'whisper-base-q5',
  kind: 'asr',
  version: '1',
  tier: 'balanced',
  file: 'ggml-base-q5_1.bin',
  url: 'https://example.org/ggml-base-q5_1.bin',
  size_bytes: 60_000_000,
  sha256: 'a'.repeat(64),
  license: 'MIT',
  source: 'https://github.com/ggml-org/whisper.cpp',
  languages: ['bn', 'en'],
  redistributable: true,
  status: 'approved',
};

describe('model manifest', () => {
  it('accepts a complete approved entry', () => {
    expect(validateModelEntry(good)).toEqual([]);
  });

  it('rejects plain HTTP, missing checksum and unapproved models', () => {
    const bad = { ...good, url: 'http://x', sha256: '', status: 'candidate' as const };
    expect(validateModelEntry(bad)).toHaveLength(3);
  });

  it('only offers valid models for download', () => {
    const list = downloadableModels({
      manifest_version: 1,
      models: [good, { ...good, id: 'nllb', redistributable: false }],
    });
    expect(list.map((m) => m.id)).toEqual(['whisper-base-q5']);
  });
});
