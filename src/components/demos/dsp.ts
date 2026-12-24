export type Waveform = 'sine' | 'saw' | 'square';

export const SAMPLE_RATE = 48_000;
export const FFT_SIZE = 8192;

/**
 * Sums harmonics up to Nyquist, so nothing can alias. The fundamental has an
 * amplitude of 1 for every waveform.
 */
export function oscillator(
  waveform: Waveform,
  frequency: number,
  length: number,
  sampleRate = SAMPLE_RATE
): Float64Array {
  const out = new Float64Array(length);
  const last =
    waveform === 'sine' ? 1 : Math.ceil(SAMPLE_RATE / 2 / frequency) - 1;
  for (let k = 1; k <= last; k += waveform === 'square' ? 2 : 1) {
    const amplitude = (waveform === 'saw' && k % 2 === 0 ? -1 : 1) / k;
    const step = (2 * Math.PI * frequency * k) / sampleRate;
    // sin(n + 1) = 2 cos(step) sin(n) - sin(n - 1): no Math.sin per sample.
    const twoCos = 2 * Math.cos(step);
    let previous = -Math.sin(step);
    let current = 0;
    for (let n = 0; n < length; n++) {
      out[n] += amplitude * current;
      const next = twoCos * current - previous;
      previous = current;
      current = next;
    }
  }
  return out;
}

/** In-place radix-2 FFT. The length must be a power of two. */
function fft(re: Float64Array, im: Float64Array) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let half = 1; half < n; half *= 2) {
    for (let k = 0; k < half; k++) {
      const cos = Math.cos((Math.PI * k) / half);
      const sin = -Math.sin((Math.PI * k) / half);
      for (let a = k; a < n; a += 2 * half) {
        const b = a + half;
        const r = re[b] * cos - im[b] * sin;
        const i = re[b] * sin + im[b] * cos;
        re[b] = re[a] - r;
        im[b] = im[a] - i;
        re[a] += r;
        im[a] += i;
      }
    }
  }
}

/** Level of each bin in dB, where a sine of amplitude 1 reads 0 dB. */
export function spectrum(samples: Float64Array): Float64Array {
  const n = samples.length;
  const re = samples.map(
    (s, i) => s * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n))
  );
  const im = new Float64Array(n);
  fft(re, im);
  // 2 / n for the one-sided spectrum, times 2 for the gain lost to Hann.
  return re
    .subarray(0, n / 2)
    .map((r, i) => 20 * Math.log10((Math.hypot(r, im[i]) * 4) / n + 1e-9));
}

const NOTES = {
  fr: 'Do Do♯ Ré Ré♯ Mi Fa Fa♯ Sol Sol♯ La La♯ Si'.split(' '),
  en: 'C C♯ D D♯ E F F♯ G G♯ A A♯ B'.split(' '),
};

export const toMidi = (hz: number) => 69 + 12 * Math.log2(hz / 440);
export const toHz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

export function noteAt(hz: number, locale: 'fr' | 'en') {
  const midi = toMidi(hz);
  const nearest = Math.round(midi);
  // The octave called 4 in English is the third one in French.
  const octave = Math.floor(nearest / 12) - (locale === 'fr' ? 2 : 1);
  return {
    name: `${NOTES[locale][nearest % 12]}${octave}`,
    cents: Math.round((midi - nearest) * 100),
  };
}
