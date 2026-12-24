import { useLayoutEffect, useRef } from 'react';
import { audioContext } from '../../lib/audio';
import { glyph, layout, naturalWidth } from './lettering';

interface ElasticWordProps {
  rows: string[];
  sound?: boolean;
  onPluck?: (letter: string) => void;
  className?: string;
}

// Server markup has no size to measure, so it is drawn for a common laptop
// and redrawn before the first paint.
const FALLBACK = { width: 1400, height: 560 };

// A minor pentatonic from A2: any two letters sound fine together.
const SCALE = [0, 3, 5, 7, 10];

const metrics = (rows: string[], width: number, height: number) => {
  const longest = Math.max(
    ...rows.map((row) => [...row].reduce((sum, c) => sum + naturalWidth(c), 0))
  );
  const stroke = Math.min(
    (width / longest) * 0.27,
    (height / rows.length) * 0.2
  );
  return { stroke, gap: stroke * 0.36 };
};

function play(index: number) {
  const ctx = audioContext();
  const semitones = SCALE[index % 5] + 12 * Math.floor(index / 5);
  const osc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  const now = ctx.currentTime;
  osc.type = 'sawtooth';
  osc.frequency.value = 110 * 2 ** (semitones / 12);
  filter.type = 'lowpass';
  filter.Q.value = 6;
  filter.frequency.setValueAtTime(2600, now);
  filter.frequency.exponentialRampToValueAtTime(180, now + 0.7);
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(0.14, now + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 1);
  osc.connect(filter).connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 1);
}

const ElasticWord = ({
  rows,
  sound = false,
  onPluck,
  className = '',
}: ElasticWordProps) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const engine = useRef<{ pluck: (index: number) => void }>(null);
  const word = rows.join('/');

  const initial = metrics(rows, FALLBACK.width, FALLBACK.height);
  const initialBoxes = layout(
    rows.map((row) => ({ weight: 1, letters: [...row].map(naturalWidth) })),
    FALLBACK.width,
    FALLBACK.height,
    initial.gap
  );

  useLayoutEffect(() => {
    const svg = svgRef.current!;
    const cells = [...svg.querySelectorAll<SVGSVGElement>('svg')];
    const chars = word.split('/').map((row) => [...row]);
    const natural = chars.map((row) => row.map(naturalWidth));
    const letters = natural.map((row) =>
      row.map((value) => ({ value, speed: 0 }))
    );
    const heights = chars.map(() => ({ value: 1, speed: 0 }));
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    let size = { width: 0, height: 0 };
    let pointer: { x: number; y: number } | null = null;
    let frame = 0;
    let visible = true;
    let last = 0;

    const draw = () => {
      const { stroke, gap } = metrics(word.split('/'), size.width, size.height);
      const boxes = layout(
        letters.map((row, r) => ({
          weight: heights[r].value,
          letters: row.map((letter) => letter.value),
        })),
        size.width,
        size.height,
        gap
      ).flat();
      boxes.forEach((box, i) => {
        const cell = cells[i];
        cell.setAttribute('x', box.x.toFixed(1));
        cell.setAttribute('y', box.y.toFixed(1));
        cell.setAttribute('width', box.w.toFixed(1));
        cell.setAttribute('height', box.h.toFixed(1));
        const path = cell.lastElementChild!;
        path.setAttribute('d', glyph(cell.dataset.char!, box.w, box.h, stroke));
        path.setAttribute('stroke-width', stroke.toFixed(1));
      });
    };

    const spring = (
      state: { value: number; speed: number },
      target: number,
      dt: number
    ) => {
      state.speed += ((target - state.value) * 130 - state.speed * 13) * dt;
      state.value = Math.max(0.42, state.value + state.speed * dt);
    };

    const step = (now: number) => {
      const dt = Math.min((now - last) / 1000, 1 / 30);
      last = now;
      // With no pointer on it, a slow wave keeps travelling through the word.
      const time = now / 1000;
      const x = pointer?.x ?? 0.5 + 0.55 * Math.sin(time * 0.7);
      const y = pointer?.y ?? 0.5 + 0.4 * Math.sin(time * 0.43);
      const strength = pointer ? 2.1 : 1.3;

      letters.forEach((row, r) => {
        const target =
          1 + 0.9 * Math.cos(Math.PI * (y - (r + 0.5) / chars.length));
        spring(heights[r], chars.length > 1 ? target : 1, dt);
        row.forEach((letter, i) => {
          const distance = (x - (i + 0.5) / row.length) * row.length;
          const bump = strength * Math.exp(-(distance ** 2) / 1.6);
          spring(letter, natural[r][i] * (1 + bump), dt);
        });
      });
      draw();
      frame = requestAnimationFrame(step);
    };

    const sync = () => {
      cancelAnimationFrame(frame);
      if (visible && !document.hidden && !still.matches) {
        last = performance.now();
        frame = requestAnimationFrame(step);
      }
    };

    const measure = () => {
      const { width, height } = svg.getBoundingClientRect();
      if (!width || !height) return;
      size = { width, height };
      svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
      draw();
    };

    const move = (event: PointerEvent) => {
      const rect = svg.getBoundingClientRect();
      pointer = {
        x: (event.clientX - rect.left) / rect.width,
        y: (event.clientY - rect.top) / rect.height,
      };
    };
    const leave = () => (pointer = null);

    engine.current = {
      pluck(index) {
        if (still.matches) return;
        const flat = letters.flat();
        flat[index].speed += 26;
        if (flat[index - 1]) flat[index - 1].speed -= 9;
        if (flat[index + 1]) flat[index + 1].speed -= 9;
      },
    };

    measure();
    const resize = new ResizeObserver(measure);
    resize.observe(svg);
    const onScreen = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    onScreen.observe(svg);
    svg.addEventListener('pointermove', move);
    svg.addEventListener('pointerleave', leave);
    svg.addEventListener('pointercancel', leave);
    document.addEventListener('visibilitychange', sync);
    still.addEventListener('change', sync);

    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      onScreen.disconnect();
      svg.removeEventListener('pointermove', move);
      svg.removeEventListener('pointerleave', leave);
      svg.removeEventListener('pointercancel', leave);
      document.removeEventListener('visibilitychange', sync);
      still.removeEventListener('change', sync);
    };
  }, [word]);

  const pluck = (index: number, letter: string) => {
    engine.current?.pluck(index);
    if (sound) play(index);
    onPluck?.(letter);
  };

  let index = -1;
  return (
    <svg
      ref={svgRef}
      aria-hidden="true"
      viewBox={`0 0 ${FALLBACK.width} ${FALLBACK.height}`}
      preserveAspectRatio="none"
      className={`block touch-pan-y select-none ${className}`}
    >
      {rows.map((row, r) =>
        [...row].map((char, i) => {
          const box = initialBoxes[r][i];
          const at = ++index;
          return (
            <svg
              key={`${r}-${i}`}
              data-char={char}
              x={box.x}
              y={box.y}
              width={box.w}
              height={box.h}
              overflow="hidden"
              onPointerDown={() => pluck(at, char)}
            >
              <rect width="100%" height="100%" fill="transparent" />
              <path
                d={glyph(char, box.w, box.h, initial.stroke)}
                fill="none"
                stroke="currentColor"
                strokeWidth={initial.stroke}
                strokeLinejoin="round"
              />
            </svg>
          );
        })
      )}
    </svg>
  );
};

export default ElasticWord;
