export const STATIONS = [
  'Concorde',
  'Tuileries',
  'Palais Royal',
  'Louvre – Rivoli',
  'Châtelet',
  'Hôtel de Ville',
  'Saint-Paul',
  'Bastille',
  'Gare de Lyon',
];

const HALT = 350;
const TRAVEL = 900;
export const LEG = HALT + TRAVEL;
// The train waits longer where the alarm rings: with one stop left, the
// wake-up screen would otherwise be gone before it can be read.
export const ALARM_HALT = 1600;

type Phase = 'sleeping' | 'awake' | 'arrived';

// At least one stop of sleep, except when the destination is the very next
// station: the alarm then rings at the start.
export function maxStopsBefore(destination: number): number {
  return Math.max(1, Math.min(3, destination - 1));
}

export function wakeStop(destination: number, before: number): number {
  return destination - Math.min(before, maxStopsBefore(destination));
}

export function tripState(
  position: number,
  destination: number,
  before: number
): { phase: Phase; next: number; stopsLeft: number } {
  const wake = wakeStop(destination, before);
  return {
    phase:
      position >= destination
        ? 'arrived'
        : position >= wake
          ? 'awake'
          : 'sleeping',
    next: Math.min(destination, Math.floor(position) + 1),
    stopsLeft: Math.max(0, Math.ceil(destination - position)),
  };
}

const ease = (x: number) => (x < 0.5 ? 2 * x * x : 1 - (2 - 2 * x) * (1 - x));

/** Position in stops after `elapsed` ms. A leg is a halt, then the ride. */
export function positionAt(
  elapsed: number,
  destination: number,
  wake: number
): number {
  const rings = wake * LEG;
  const time =
    elapsed <= rings ? elapsed : Math.max(rings, elapsed - ALARM_HALT);
  const leg = Math.floor(time / LEG);
  const ride = Math.max(0, time - leg * LEG - HALT) / TRAVEL;
  return Math.min(destination, leg + ease(ride));
}
