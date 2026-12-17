import type { LanguageCode } from '@/types/pipeline';

/** Mirrors models/model-manifest.json at the repo root (spec §6). */
export type ModelKind = 'asr' | 'vad' | 'translation' | 'tts';
export type PerformanceTier = 'fast' | 'balanced' | 'accuracy';

export interface ModelEntry {
  id: string;
  kind: ModelKind;
  version: string;
  tier?: PerformanceTier;
  file: string;
  url: string;
  size_bytes: number;
  sha256: string;
  license: string;
  source: string;
  languages: LanguageCode[];
  redistributable: boolean;
  status: 'candidate' | 'approved' | 'rejected';
}

export interface ModelManifest {
  manifest_version: number;
  models: ModelEntry[];
}

const SHA256 = /^[0-9a-f]{64}$/;

/** Problems that block a model from being offered for download. */
export function validateModelEntry(entry: ModelEntry): string[] {
  const problems: string[] = [];
  if (!entry.url.startsWith('https://')) problems.push('url must use HTTPS');
  if (!SHA256.test(entry.sha256)) problems.push('sha256 missing or malformed');
  if (!(entry.size_bytes > 0)) problems.push('size_bytes must be positive');
  if (!entry.license) problems.push('license missing');
  if (!entry.redistributable) problems.push('not cleared for redistribution');
  if (entry.status !== 'approved') problems.push(`status is ${entry.status}`);
  return problems;
}

export function downloadableModels(manifest: ModelManifest): ModelEntry[] {
  return manifest.models.filter((m) => validateModelEntry(m).length === 0);
}

/** Free space needed, with headroom for the temp file used by atomic install. */
export function requiredFreeBytes(entry: ModelEntry): number {
  return entry.size_bytes * 2;
}
