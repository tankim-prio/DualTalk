/** Small helpers for 16-bit mono microphone audio. */

export function joinPcm(chunks: Int16Array[]): Int16Array {
  const out = new Int16Array(chunks.reduce((n, c) => n + c.length, 0));
  let at = 0;
  for (const chunk of chunks) {
    out.set(chunk, at);
    at += chunk.length;
  }
  return out;
}

/** Interleaved channels → one channel. */
export function toMono(samples: Int16Array, channels: number): Int16Array {
  if (channels <= 1) return samples;
  const out = new Int16Array(Math.floor(samples.length / channels));
  for (let i = 0; i < out.length; i++) {
    let sum = 0;
    for (let c = 0; c < channels; c++) sum += samples[i * channels + c];
    out[i] = Math.round(sum / channels);
  }
  return out;
}

/** Some phones ignore the requested rate, but Whisper needs 16 kHz. Averages when reducing the rate. */
export function resample(samples: Int16Array, from: number, to = 16000): Int16Array {
  if (from === to || samples.length === 0) return samples;
  const ratio = from / to;
  const out = new Int16Array(Math.floor(samples.length / ratio));
  for (let i = 0; i < out.length; i++) {
    const start = i * ratio;
    if (ratio > 1) {
      const first = Math.floor(start);
      const last = Math.min(samples.length, Math.max(first + 1, Math.floor(start + ratio)));
      let sum = 0;
      for (let j = first; j < last; j++) sum += samples[j];
      out[i] = Math.round(sum / (last - first));
    } else {
      const left = Math.floor(start);
      const right = Math.min(left + 1, samples.length - 1);
      out[i] = Math.round(samples[left] + (samples[right] - samples[left]) * (start - left));
    }
  }
  return out;
}

/** Loudness from 0 to 1. Near zero means the microphone heard nothing. */
export function loudness(samples: Int16Array): number {
  if (samples.length === 0) return 0;
  let sum = 0;
  for (const s of samples) sum += s * s;
  return Math.sqrt(sum / samples.length) / 32768;
}

/** Adds silence at the end; Whisper returns nothing for clips under a second. */
export function padTo(samples: Int16Array, minimum: number): Int16Array {
  if (samples.length >= minimum) return samples;
  const out = new Int16Array(minimum);
  out.set(samples);
  return out;
}
