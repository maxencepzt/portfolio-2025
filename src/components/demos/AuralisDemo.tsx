import { useEffect, useId, useRef, useState, type MouseEvent } from 'react';
import posthog from 'posthog-js';
import { useI18n } from '../../i18n';
import { audioContext } from '../../lib/audio';
import {
  FFT_SIZE,
  SAMPLE_RATE,
  noteAt,
  oscillator,
  spectrum,
  toHz,
  toMidi,
  type Waveform,
} from './dsp';

const WAVEFORMS = ['sine', 'saw', 'square'] as const;
const OSCILLATOR_TYPE = {
  sine: 'sine',
  saw: 'sawtooth',
  square: 'square',
} as const;
const MAX_GAIN = { sine: 0.16, saw: 0.08, square: 0.08 };

// Same values as index.css: Tailwind drops the variables no class uses, so the
// canvas cannot rely on reading them.
const GRID = '#1a2028';
const TRACE = '#4fd1e8';
const PEAK = '#f2a93b';
const FOG = '#9aa3b2';

const INITIAL = { frequency: 110, level: -12 };

const LOW = 20;
const HIGH = 20_000;
const FLOOR = -96;
const MIN_LEVEL = -60;
const PLOT = { left: 36, right: 18, top: 12, bottom: 26 };
const TICKS = [20, 50, 100, 200, 500, 1000, 2000, 5000, 10_000, 20_000];

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));
const xOf = (hz: number, width: number) =>
  (width * Math.log(hz / LOW)) / Math.log(HIGH / LOW);
const hzAt = (x: number, width: number) => LOW * (HIGH / LOW) ** (x / width);

interface Signal {
  frequency: number;
  level: number;
  waveform: Waveform;
  note: string;
}

function fitCanvas(canvas: HTMLCanvasElement) {
  const ratio = Math.min(devicePixelRatio, 2);
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  const ctx = canvas.getContext('2d')!;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  return { ctx, width, height };
}

/** Highest level seen by each pixel column of a log axis. */
function toColumns(bins: Float64Array, width: number) {
  const binAt = (x: number) => (hzAt(x, width) * FFT_SIZE) / SAMPLE_RATE;
  return Float64Array.from({ length: Math.floor(width) + 1 }, (_, x) => {
    const from = binAt(x - 0.5);
    const to = Math.min(binAt(x + 0.5), bins.length - 1);
    if (to - from > 1) {
      return Math.max(...bins.subarray(Math.ceil(from), Math.floor(to) + 1));
    }
    // In the low end a bin spans many pixels: join them with a smooth curve.
    const at = binAt(x);
    const i = Math.floor(at);
    const f = at - i;
    const [a, b, c, d] = bins.subarray(i - 1, i + 3);
    return (
      b +
      0.5 *
        f *
        (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)))
    );
  });
}

function startAnalyser(
  spectrumCanvas: HTMLCanvasElement,
  scopeCanvas: HTMLCanvasElement
) {
  const style = getComputedStyle(spectrumCanvas);
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  let signal: Signal | undefined;
  let stale = true;
  let visible = false;
  let frame = 0;
  let lastTime = 0;
  let screen = fitCanvas(spectrumCanvas);
  let target = new Float64Array();
  let shown = new Float64Array();
  let peaks = new Float64Array();

  function drawScope({ frequency, level, waveform }: Signal) {
    const { ctx, width, height } = fitCanvas(scopeCanvas);
    const middle = height / 2;
    // Time base in ms, stepped like the knob of a scope.
    const span = [0.5, 1, 2, 5, 10, 20, 50].find(
      (ms) => (ms * frequency) / 1000 >= 2
    )!;
    ctx.strokeStyle = GRID;
    ctx.beginPath();
    for (let i = 1; i < 10; i++) {
      const x = Math.round((width * i) / 10) + 0.5;
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    ctx.moveTo(0, Math.round(middle) + 0.5);
    ctx.lineTo(width, Math.round(middle) + 0.5);
    ctx.stroke();

    const samples = oscillator(
      waveform,
      frequency,
      Math.ceil(width) + 1,
      (width / span) * 1000
    );
    // A quarter of the level in dB, so a quiet wave keeps a readable shape.
    const scale = (height / 2 - 6) * 10 ** (level / 80);
    // The saw is the tallest: it reaches pi / 2, plus the Gibbs overshoot.
    const top = 1.85;
    ctx.strokeStyle = TRACE;
    ctx.lineWidth = 1.5;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    samples.forEach((s, x) => ctx.lineTo(x, middle - (s / top) * scale));
    ctx.stroke();

    ctx.fillStyle = FOG;
    ctx.font = `12px ${style.fontFamily}`;
    ctx.textAlign = 'right';
    ctx.fillText(`${span} ms`, width - 12, height - 8);
  }

  function drawSpectrum({ frequency, level, note }: Signal) {
    const { ctx, width, height } = screen;
    const plotWidth = width - PLOT.left - PLOT.right;
    const plotHeight = height - PLOT.top - PLOT.bottom;
    const yOf = (db: number) => (plotHeight * clamp(db, FLOOR, 0)) / FLOOR;

    ctx.clearRect(0, 0, width, height);
    ctx.save();
    ctx.translate(PLOT.left, PLOT.top);
    ctx.font = `12px ${style.fontFamily}`;
    ctx.lineJoin = 'round';

    ctx.strokeStyle = GRID;
    ctx.fillStyle = FOG;
    ctx.beginPath();
    ctx.textAlign = 'right';
    for (let db = 0; db >= FLOOR; db -= 24) {
      const y = Math.round(yOf(db)) + 0.5;
      ctx.moveTo(0, y);
      ctx.lineTo(plotWidth, y);
      ctx.fillText(String(db).replace('-', '−'), -8, y + 4);
    }
    ctx.textAlign = 'center';
    for (const hz of TICKS) {
      const x = Math.round(xOf(hz, plotWidth)) + 0.5;
      ctx.moveTo(x, 0);
      ctx.lineTo(x, plotHeight);
      if (plotWidth > 420 || /^10+$/.test(String(hz))) {
        const label = hz < 1000 ? String(hz) : `${hz / 1000}k`;
        ctx.fillText(label, x, plotHeight + 18);
      }
    }
    ctx.stroke();

    const line = (levels: Float64Array) => {
      ctx.beginPath();
      levels.forEach((db, x) => ctx.lineTo(x, yOf(db)));
    };

    line(peaks);
    ctx.strokeStyle = PEAK;
    ctx.globalAlpha = 0.75;
    ctx.lineWidth = 1;
    ctx.stroke();

    line(shown);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = TRACE;
    ctx.lineWidth = 1.25;
    ctx.shadowColor = TRACE;
    ctx.shadowBlur = 8;
    ctx.stroke();
    ctx.shadowBlur = 0;

    ctx.lineTo(plotWidth, plotHeight);
    ctx.lineTo(0, plotHeight);
    const fill = ctx.createLinearGradient(0, 0, 0, plotHeight);
    fill.addColorStop(0, `${TRACE}66`);
    fill.addColorStop(1, `${TRACE}00`);
    ctx.fillStyle = fill;
    ctx.fill();

    // The note sits left of the fundamental, where the spectrum is empty.
    const x = xOf(frequency, plotWidth);
    const y = yOf(level);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, 2 * Math.PI);
    ctx.fill();
    ctx.font = `600 15px ${style.fontFamily}`;
    ctx.textAlign = 'right';
    ctx.fillText(note, x - 13, y + 5);
    ctx.restore();
  }

  function draw(time: number) {
    frame = 0;
    if (!signal) return;
    const still = reducedMotion.matches;
    const { level } = signal;
    const plotWidth = screen.width - PLOT.left - PLOT.right;

    if (stale) {
      target = toColumns(
        spectrum(oscillator(signal.waveform, signal.frequency, FFT_SIZE)),
        plotWidth
      );
      if (shown.length !== target.length) {
        shown = new Float64Array(target.length).fill(FLOOR);
        peaks = shown.slice();
      }
      drawScope(signal);
      stale = false;
    }

    const elapsed = Math.min((time - lastTime) / 1000, 0.05);
    lastTime = time;
    const attack = still ? 1 : 1 - Math.exp(-elapsed / 0.05);
    const release = still ? 1 : 1 - Math.exp(-elapsed / 0.18);
    target.forEach((db, x) => {
      // White noise through an FFT: the power of a bin is exponential.
      const noise = still
        ? FLOOR
        : -90 + 10 * Math.log10(-Math.log(1 - Math.random()) + 1e-3);
      const goal = Math.max(db + level, noise, FLOOR);
      shown[x] += (goal - shown[x]) * (goal > shown[x] ? attack : release);
      peaks[x] = still ? shown[x] : Math.max(shown[x], peaks[x] - 14 * elapsed);
    });
    drawSpectrum(signal);
    if (!still) request();
  }

  function request() {
    if (visible && !frame) frame = requestAnimationFrame(draw);
  }

  const resize = new ResizeObserver(() => {
    screen = fitCanvas(spectrumCanvas);
    stale = true;
    request();
  });
  resize.observe(spectrumCanvas);

  const intersection = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) return request();
    cancelAnimationFrame(frame);
    frame = 0;
  });
  intersection.observe(spectrumCanvas);

  return {
    update(next: Signal) {
      signal = next;
      stale = true;
      request();
    },
    stop() {
      resize.disconnect();
      intersection.disconnect();
      cancelAnimationFrame(frame);
    },
  };
}

export default function AuralisDemo() {
  const { t, locale } = useI18n();
  const copy = t.demos.auralis;
  const id = useId();

  const [frequency, setFrequency] = useState(INITIAL.frequency);
  const [level, setLevel] = useState(INITIAL.level);
  const [waveform, setWaveform] = useState<Waveform>('saw');
  const [playing, setPlaying] = useState(false);

  const spectrumRef = useRef<HTMLCanvasElement>(null);
  const scopeRef = useRef<HTMLCanvasElement>(null);
  const analyser = useRef<ReturnType<typeof startAnalyser>>(null);
  // Where a finger landed, until it moves sideways: it may be scrolling.
  const touchX = useRef<number | null>(null);
  const voice = useRef<{ source: OscillatorNode; gain: GainNode }>(null);

  const note = noteAt(frequency, locale);
  const hz = frequency.toLocaleString(locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
    useGrouping: false,
  });
  const cents = note.cents.toLocaleString(locale, {
    signDisplay: 'exceptZero',
  });

  useEffect(() => {
    const started = startAnalyser(spectrumRef.current!, scopeRef.current!);
    analyser.current = started;
    return () => started.stop();
  }, []);

  useEffect(() => {
    analyser.current?.update({ frequency, level, waveform, note: note.name });
  }, [frequency, level, waveform, note.name]);

  // One event per gesture: a drag goes through hundreds of notes.
  useEffect(() => {
    if (frequency === INITIAL.frequency && level === INITIAL.level) return;
    const settled = setTimeout(
      () =>
        posthog.capture('demo_interacted', {
          project: 'Auralis',
          action: 'note_picked',
          note: noteAt(frequency, 'en').name,
          frequency: Math.round(frequency),
          level: Math.round(level),
        }),
      600
    );
    return () => clearTimeout(settled);
  }, [frequency, level]);

  useEffect(() => {
    if (!playing) return;
    const startedAt = Date.now();
    posthog.capture('demo_interacted', {
      project: 'Auralis',
      action: 'sound_started',
    });
    const context = audioContext();
    const source = new OscillatorNode(context);
    const gain = new GainNode(context, { gain: 0 });
    source.connect(gain).connect(context.destination);
    source.start();
    voice.current = { source, gain };

    const stopWhenHidden = () => {
      if (document.hidden) setPlaying(false);
    };
    document.addEventListener('visibilitychange', stopWhenHidden);
    return () => {
      document.removeEventListener('visibilitychange', stopWhenHidden);
      posthog.capture('demo_interacted', {
        project: 'Auralis',
        action: 'sound_stopped',
        duration_ms: Date.now() - startedAt,
      });
      voice.current = null;
      gain.gain.setTargetAtTime(0, context.currentTime, 0.02);
      source.stop(context.currentTime + 0.2);
    };
  }, [playing]);

  // Declared after the effect that creates the voice, so it also sets it up.
  useEffect(() => {
    if (!voice.current) return;
    const { source, gain } = voice.current;
    const now = source.context.currentTime;
    source.type = OSCILLATOR_TYPE[waveform];
    source.frequency.setTargetAtTime(frequency, now, 0.03);
    // Half the level in dB, or most of the plot would be inaudible.
    const volume = MAX_GAIN[waveform] * 10 ** (level / 40);
    gain.gain.setTargetAtTime(volume, now, 0.03);
  }, [playing, frequency, level, waveform]);

  function pick(event: MouseEvent<HTMLCanvasElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - box.left - PLOT.left;
    const y = event.clientY - box.top - PLOT.top;
    const width = box.width - PLOT.left - PLOT.right;
    const height = box.height - PLOT.top - PLOT.bottom;
    setFrequency(clamp(hzAt(x, width), 40, 4000));
    setLevel(clamp((y / height) * FLOOR, MIN_LEVEL, 0));
  }

  return (
    <figure
      role="group"
      aria-label={copy.label}
      className="w-full overflow-hidden rounded-md border border-grid bg-panel text-sm text-fog"
    >
      <div className="flex flex-wrap justify-between gap-x-6 px-4 py-3">
        <span className="font-semibold text-white">{copy.spectrum}</span>
        <span>{copy.hint}</span>
      </div>
      <canvas
        ref={spectrumRef}
        aria-hidden="true"
        className="block h-60 w-full cursor-crosshair touch-pan-y border-y border-grid bg-night select-none sm:h-80"
        onPointerDown={(event) => {
          if (event.button) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          const isTouch = event.pointerType === 'touch';
          touchX.current = isTouch ? event.clientX : null;
          if (!isTouch) pick(event);
        }}
        onPointerMove={(event) => {
          if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
          if (
            touchX.current !== null &&
            Math.abs(event.clientX - touchX.current) < 8
          ) {
            return;
          }
          touchX.current = null;
          pick(event);
        }}
        onClick={pick}
      />
      <div className="px-4 py-2.5 font-semibold text-white">{copy.scope}</div>
      <canvas
        ref={scopeRef}
        aria-hidden="true"
        className="block h-24 w-full border-y border-grid bg-night"
      />

      <dl className="grid grid-cols-[1.1fr_1.5fr_1fr] gap-x-3 border-b border-grid px-4 py-4 tabular-nums">
        <div>
          <dt>{copy.note}</dt>
          <dd className="text-3xl font-semibold text-white sm:text-5xl">
            {note.name}
          </dd>
        </div>
        <div>
          <dt>Hz</dt>
          <dd className="text-3xl font-semibold text-white sm:text-5xl">
            {hz}
          </dd>
        </div>
        <div>
          <dt>{copy.cents}</dt>
          <dd className="text-3xl font-semibold text-white sm:text-5xl">
            {cents}
          </dd>
        </div>
      </dl>

      <div className="flex flex-wrap items-end gap-x-6 gap-y-4 p-4">
        <label className="min-w-0 flex-[1_1_12rem]">
          {copy.frequency}
          {/* One step per semitone, so the arrow keys play in tune. */}
          <input
            type="range"
            min={28}
            max={107}
            value={Math.round(toMidi(frequency))}
            aria-valuetext={`${note.name}, ${hz} Hz`}
            onChange={(event) => setFrequency(toHz(event.target.valueAsNumber))}
            className="block h-11 w-full cursor-pointer accent-trace scheme-dark"
          />
        </label>

        <fieldset className="min-w-0 grow sm:grow-0">
          <legend className="sr-only">{copy.waveform}</legend>
          <div className="flex rounded border border-fog/50">
            {WAVEFORMS.map((name) => (
              <label
                key={name}
                className="flex h-11 min-w-16 grow cursor-pointer items-center justify-center rounded-[3px] px-3 text-white has-checked:bg-white has-checked:font-semibold has-checked:text-night has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-white"
              >
                <input
                  type="radio"
                  name={id}
                  checked={waveform === name}
                  onChange={() => {
                    setWaveform(name);
                    posthog.capture('demo_interacted', {
                      project: 'Auralis',
                      action: 'waveform_changed',
                      waveform: name,
                    });
                  }}
                  className="sr-only"
                />
                {copy[name]}
              </label>
            ))}
          </div>
        </fieldset>

        <button
          type="button"
          onClick={() => {
            // Safari only unlocks sound from inside the click itself.
            if (!playing) audioContext();
            setPlaying(!playing);
          }}
          className="h-11.5 min-w-28 grow rounded bg-trace px-5 font-semibold text-night hover:bg-white sm:grow-0 focus-visible:outline-white"
        >
          {playing ? copy.stop : copy.listen}
        </button>
      </div>
    </figure>
  );
}
