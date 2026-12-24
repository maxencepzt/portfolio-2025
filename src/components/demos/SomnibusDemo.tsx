import { useEffect, useId, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import posthog from 'posthog-js';
import { useI18n } from '../../i18n';
import { audioContext } from '../../lib/audio';
import {
  STATIONS,
  maxStopsBefore,
  positionAt,
  tripState,
  wakeStop,
} from './trip';

const LAST = STATIONS.length - 1;

const ICONS = {
  bell: 'M12 2a2 2 0 0 0-2 2v.4A6.5 6.5 0 0 0 5.5 10.7V15L3.5 18v1h17v-1l-2-3v-4.3A6.5 6.5 0 0 0 14 4.4V4a2 2 0 0 0-2-2ZM9.5 20.5a2.5 2.5 0 0 0 5 0Z',
  moon: 'M10 2.5a9.7 9.7 0 1 0 11.5 11.5A8 8 0 0 1 10 2.5Z',
  check: 'M9.5 19.5 2.5 12.5l2.8-2.8 4.2 4.2 9.2-9.2 2.8 2.8Z',
};

function Icon({
  name,
  className,
}: {
  name: keyof typeof ICONS;
  className: string;
}) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d={ICONS[name]} />
    </svg>
  );
}

function beep() {
  const audio = audioContext();
  [660, 880, 660, 880].forEach((frequency, i) => {
    const at = audio.currentTime + i * 0.22;
    const tone = audio.createOscillator();
    const gain = audio.createGain();
    tone.frequency.value = frequency;
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(0.07, at + 0.02);
    gain.gain.linearRampToValueAtTime(0, at + 0.18);
    tone.connect(gain).connect(audio.destination);
    tone.start(at);
    tone.stop(at + 0.2);
  });
}

const capture = (action: string, details = {}) =>
  posthog.capture('demo_interacted', {
    project: 'Somnibus',
    action,
    ...details,
  });

const reducedMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export default function SomnibusDemo() {
  const copy = useI18n().t.demos.somnibus;
  const id = useId();
  const track = useRef<HTMLDivElement>(null);
  const phone = useRef<HTMLDivElement>(null);
  const [destination, setDestination] = useState(STATIONS.indexOf('Bastille'));
  const [chosenBefore, setChosenBefore] = useState(1);
  // Last station reached, null until the trip starts.
  const [stop, setStop] = useState<number | null>(null);

  const maxBefore = maxStopsBefore(destination);
  const before = Math.min(chosenBefore, maxBefore);
  const wake = wakeStop(destination, before);
  const running = stop !== null && stop < destination;
  const state = stop === null ? null : tripState(stop, destination, before);
  const phase = state?.phase;

  // Written straight to the DOM: only a new station is worth a render.
  const moveTrain = (position: number) =>
    track.current?.style.setProperty('--train', String(position / LAST));

  const reset = () => {
    setStop(null);
    moveTrain(0);
  };

  useEffect(() => {
    if (!running) return;
    const jump = reducedMotion();
    let elapsed = 0;
    let last = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      // Frames stop in a hidden tab; the cap makes the trip resume where it was.
      elapsed += Math.min(100, Math.max(0, now - last));
      last = now;
      const position = positionAt(elapsed, destination, wake);
      const reached = Math.floor(position);
      moveTrain(jump ? reached : position);
      setStop(reached);
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [running, destination, wake]);

  useEffect(() => {
    if (phase === 'arrived') capture('trip_finished');
    if (phase !== 'awake') return;
    capture('alarm_rang');
    beep();
    navigator.vibrate?.([200, 100, 200]);
    if (reducedMotion()) return;
    const shake = phone.current?.animate(
      [0, -7, 6, -7, 7, -5, 0].map((x) => ({
        transform: `translateX(${x}px) rotate(${x / 5}deg)`,
      })),
      { duration: 170, iterations: 6 }
    );
    return () => shake?.cancel();
  }, [phase]);

  const stops = (n: number) =>
    n === 1 ? copy.one_stop : copy.many_stops.replace('{n}', String(n));
  const wakeDetail = (left: number) =>
    copy.wake_detail
      .replace('{count}', stops(left))
      .replace('{station}', STATIONS[destination]);
  const arrived = copy.arrived.replace('{station}', STATIONS[destination]);

  const screen = {
    idle: {
      icon: 'bell',
      title: STATIONS[destination],
      detail: `${copy.before} ${copy.stops[before - 1]}`,
    },
    sleeping: {
      icon: 'moon',
      title: copy.sleeping,
      detail: copy.next.replace('{station}', STATIONS[state?.next ?? 0]),
    },
    awake: {
      icon: 'bell',
      title: copy.wake,
      detail: wakeDetail(state?.stopsLeft ?? before),
    },
    arrived: { icon: 'check', title: arrived, detail: '' },
  } as const;
  const { icon, title, detail } = screen[phase ?? 'idle'];

  return (
    <div role="group" aria-label={copy.label} className="@container text-ink">
      <p className="text-lg font-medium">{copy.hint}</p>

      <fieldset className="mt-6 min-w-0">
        <legend className="text-lg font-bold">{copy.destination}</legend>
        <div
          ref={track}
          style={{ '--train': 0, '--wake': wake / LAST } as CSSProperties}
          className="relative mt-3 @xl:mt-0 @xl:pt-28 @xl:pr-16 @xl:pb-12"
        >
          <div className="relative">
            {/* From the centre of the first station to the centre of the last.
                Moving parts sit on the far end and shift back from it, so they
                never overflow the page on the right. */}
            <div
              aria-hidden="true"
              className="absolute inset-y-[calc(100%/18)] left-10 w-11 @xl:inset-x-[calc(100%/18)] @xl:inset-y-0 @xl:h-11 @xl:w-auto"
            >
              <div className="bg-ink absolute inset-y-0 left-1/2 w-3.5 -translate-x-1/2 @xl:inset-x-0 @xl:inset-y-auto @xl:top-1/2 @xl:h-3.5 @xl:w-auto @xl:translate-x-0 @xl:-translate-y-1/2" />
              <div className="absolute inset-y-0 left-1/2 w-1 -translate-x-1/2 @xl:inset-x-0 @xl:inset-y-auto @xl:top-1/2 @xl:h-1 @xl:w-auto @xl:translate-x-0 @xl:-translate-y-1/2">
                <div className="bg-paper size-full origin-top scale-y-[var(--train)] @xl:origin-left @xl:scale-x-[var(--train)] @xl:scale-y-100" />
              </div>
              <div className="absolute inset-0 translate-y-[calc((var(--wake)-1)*100%)] transition-transform duration-300 @xl:translate-x-[calc((var(--wake)-1)*100%)] @xl:translate-y-0">
                <span className="bg-ink text-metro absolute top-full -left-10 grid size-9 -translate-y-1/2 place-items-center rounded-full @xl:top-12 @xl:left-full @xl:-translate-x-1/2 @xl:translate-y-0">
                  <Icon name="bell" className="size-5" />
                </span>
              </div>
            </div>

            <ol lang="fr" className="grid @xl:grid-cols-9">
              {STATIONS.map((station, i) => {
                const dot =
                  'size-7 shrink-0 rounded-full border-[5px] border-ink bg-paper';
                const name =
                  'rounded-[4px] px-2 leading-7 whitespace-nowrap @xl:absolute @xl:bottom-10 @xl:left-1/2 @xl:origin-bottom-left @xl:-rotate-45';
                const box =
                  'relative flex h-11 items-center gap-3 pl-12 @xl:justify-center @xl:pl-0';
                return (
                  <li key={station}>
                    {i === 0 ? (
                      <div className={box}>
                        <span className={dot} />
                        <span className={`${name} font-medium`}>{station}</span>
                      </div>
                    ) : (
                      <label className={`${box} cursor-pointer`}>
                        <input
                          type="radio"
                          name={`${id}-destination`}
                          checked={destination === i}
                          onChange={() => {
                            setDestination(i);
                            reset();
                            capture('destination_changed', {
                              destination: station,
                            });
                          }}
                          className={`${dot} peer cursor-pointer appearance-none transition-transform checked:scale-125`}
                        />
                        <span
                          className={`${name} peer-checked:bg-ink peer-checked:text-paper font-medium decoration-2 underline-offset-4 hover:underline peer-checked:font-bold`}
                        >
                          {station}
                        </span>
                      </label>
                    )}
                  </li>
                );
              })}
            </ol>

            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-[calc(100%/18)] left-10 w-11 translate-y-[calc((var(--train)-1)*100%)] @xl:inset-x-[calc(100%/18)] @xl:inset-y-0 @xl:h-11 @xl:w-auto @xl:translate-x-[calc((var(--train)-1)*100%)] @xl:translate-y-0"
            >
              <svg
                viewBox="0 0 52 28"
                className="absolute top-full left-1/2 w-13 -translate-x-1/2 -translate-y-1/2 rotate-90 @xl:top-1/2 @xl:left-full @xl:rotate-0"
              >
                <path
                  d="M4 2h34q12 4 12 18v6H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Z"
                  className="fill-paper stroke-ink"
                  strokeWidth="4"
                />
                <path
                  d="M8 8h8v8H8zM20 8h8v8h-8zM32 8h6q4 2 5 8H32z"
                  className="fill-ink"
                />
              </svg>
            </div>
          </div>
        </div>
      </fieldset>

      <div className="mt-8 grid gap-6 @xl:mt-4 @xl:grid-cols-[1fr_17rem] @xl:gap-10">
        <div className="grid content-start gap-6">
          <fieldset className="min-w-0">
            <legend className="text-lg font-bold">{copy.before}</legend>
            <div className="border-ink mt-3 grid grid-cols-3 overflow-hidden rounded-[6px] border-2">
              {copy.stops.map((label, i) => (
                <label
                  key={label}
                  className="border-ink relative has-checked:bg-ink has-checked:text-paper has-focus-visible:outline-paper grid min-h-14 cursor-pointer place-items-center px-2 py-2 text-center text-[0.9375rem] leading-tight font-semibold -outline-offset-6 not-first:border-l-2 has-disabled:cursor-not-allowed has-disabled:font-normal has-disabled:line-through has-focus-visible:outline-3"
                >
                  <input
                    type="radio"
                    name={`${id}-before`}
                    checked={before === i + 1}
                    disabled={i + 1 > maxBefore}
                    onChange={() => {
                      setChosenBefore(i + 1);
                      reset();
                      capture('wake_changed', { stops_before: i + 1 });
                    }}
                    className="sr-only"
                  />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>
          <button
            type="button"
            onClick={() => {
              if (stop !== null) {
                capture('trip_reset', { phase });
                return reset();
              }
              audioContext(); // unlocked by this click, the alarm rings later
              setStop(0);
              capture('trip_started', {
                destination: STATIONS[destination],
                stops_before: before,
              });
            }}
            className="bg-ink text-paper min-h-14 rounded-[6px] px-6 text-lg font-bold transition-transform @xl:min-w-72 @xl:justify-self-start active:scale-[0.98]"
          >
            {stop === null ? copy.start : copy.reset}
          </button>
        </div>

        <div
          ref={phone}
          aria-hidden="true"
          className={`flex min-h-72 flex-col justify-between rounded-[28px] p-6 ${phase === 'awake' ? 'bg-paper text-ink' : 'bg-ink text-paper'}`}
        >
          <Icon
            name={icon}
            className={`-ml-2.5 size-20 ${phase === 'awake' ? '' : 'text-metro'}`}
          />
          <div>
            {!phase && <p>{copy.destination}</p>}
            <p
              className={`display ${phase === 'awake' ? 'text-[2.625rem] whitespace-nowrap' : 'text-3xl'}`}
            >
              {title}
            </p>
            {detail && <p className="mt-3 leading-snug">{detail}</p>}
          </div>
        </div>
      </div>

      {/* Not the panel itself: its text changes at every stop. */}
      <p aria-live="polite" className="sr-only">
        {phase === 'sleeping' && copy.sleeping}
        {phase === 'awake' && `${copy.wake} ${wakeDetail(before)}`}
        {phase === 'arrived' && arrived}
      </p>
    </div>
  );
}
