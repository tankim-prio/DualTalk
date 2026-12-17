import type { LanguageCode, UtteranceMessage } from '@/types/pipeline';

const LANGUAGES: readonly LanguageCode[] = ['bn', 'en'];
const MAX_TEXT_LENGTH = 2000;

/** Validates an incoming peer message. Returns null if it must be dropped. */
export function parseUtteranceMessage(raw: unknown): UtteranceMessage | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const m = raw as Record<string, unknown>;
  if (m.schema_version !== 1) return null;
  if (typeof m.session_id !== 'string' || m.session_id.length === 0) return null;
  if (typeof m.utterance_id !== 'string' || m.utterance_id.length === 0) return null;
  if (typeof m.sequence !== 'number' || !Number.isInteger(m.sequence) || m.sequence < 0) return null;
  if (!LANGUAGES.includes(m.source_language as LanguageCode)) return null;
  if (typeof m.text !== 'string' || m.text.length > MAX_TEXT_LENGTH) return null;
  if (typeof m.is_final !== 'boolean') return null;
  if (typeof m.timestamp !== 'number') return null;
  return m as unknown as UtteranceMessage;
}

/**
 * Delivers final utterances in sequence order exactly once (spec §5, §8:
 * ordering, duplicate prevention, no duplicate speech, stale expiry).
 */
export class MessageSequencer {
  private nextSequence = 0;
  /** null marks a stale message: it fills its slot but is never spoken. */
  private pending = new Map<number, UtteranceMessage | null>();

  constructor(
    private readonly options: { maxPending?: number; staleAfterMs?: number } = {},
  ) {}

  /** Returns the messages now ready to translate/speak, in order. */
  accept(message: UtteranceMessage, nowMs: number = Date.now()): UtteranceMessage[] {
    const staleAfterMs = this.options.staleAfterMs ?? 30_000;
    const maxPending = this.options.maxPending ?? 32;

    if (!message.is_final) return [];
    if (message.sequence < this.nextSequence) return []; // already delivered
    if (this.pending.has(message.sequence)) return []; // duplicate while waiting

    const isStale = nowMs - message.timestamp > staleAfterMs;
    this.pending.set(message.sequence, isStale ? null : message);

    // Bounded queue: if a gap never fills, skip ahead instead of growing forever.
    if (this.pending.size > maxPending) {
      this.nextSequence = Math.min(...this.pending.keys());
    }
    return this.drain();
  }

  private drain(): UtteranceMessage[] {
    const ready: UtteranceMessage[] = [];
    while (this.pending.has(this.nextSequence)) {
      const next = this.pending.get(this.nextSequence);
      if (next) ready.push(next);
      this.pending.delete(this.nextSequence);
      this.nextSequence += 1;
    }
    return ready;
  }

  reset(): void {
    this.nextSequence = 0;
    this.pending.clear();
  }
}
