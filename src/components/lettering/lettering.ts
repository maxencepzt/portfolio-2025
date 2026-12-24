type Point = [x: number, y: number];

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

const line = (...points: Point[]) =>
  points.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`);

// Drawn letters, not a font: each one is a stroke of constant thickness `t`
// laid out in a box of any size, so stretching moves the stems apart instead
// of distorting them. Strokes run past the box where the letter has to end
// flush with it; the caller clips.
const GLYPHS: Record<
  string,
  (w: number, h: number, t: number) => (string | string[])[]
> = {
  A: (w, h, t) => [
    line([t / 2, h], [t / 2, t / 2], [w - t / 2, t / 2], [w - t / 2, h]),
    line([0, h * 0.62], [w, h * 0.62]),
  ],
  C: (w, h, t) => [
    line([w, t / 2], [t / 2, t / 2], [t / 2, h - t / 2], [w, h - t / 2]),
  ],
  E: (w, h, t) => [
    line([w, t / 2], [t / 2, t / 2], [t / 2, h - t / 2], [w, h - t / 2]),
    line([0, h / 2], [w - t * 0.3, h / 2]),
  ],
  I: (w, h, t) => [
    line([0, t / 2], [w, t / 2]),
    line([w / 2, 0], [w / 2, h]),
    line([0, h - t / 2], [w, h - t / 2]),
  ],
  M: (w, h, t) => [
    line(
      [t / 2, h],
      [t / 2, t / 2],
      [w / 2, h * 0.62],
      [w - t / 2, t / 2],
      [w - t / 2, h]
    ),
  ],
  N: (w, h, t) => [
    line([t / 2, h], [t / 2, t / 2], [w - t / 2, h - t / 2], [w - t / 2, 0]),
  ],
  O: (w, h, t) => [
    line(
      [t / 2, t / 2],
      [w - t / 2, t / 2],
      [w - t / 2, h - t / 2],
      [t / 2, h - t / 2]
    ),
    'Z',
  ],
  P: (w, h, t) => [
    line(
      [t / 2, h],
      [t / 2, t / 2],
      [w - t / 2, t / 2],
      [w - t / 2, h * 0.6],
      [t / 2, h * 0.6]
    ),
  ],
  T: (w, h, t) => [line([0, t / 2], [w, t / 2]), line([w / 2, 0], [w / 2, h])],
  X: (w, h, t) => {
    // Extended past both ends so the clip gives flat terminals.
    const [dx, dy] = [w - t * 1.15, h];
    const [ax, ay] = [t * 0.575 - dx * 0.2, -dy * 0.2];
    const [bx, by] = [w - t * 0.575 + dx * 0.2, h + dy * 0.2];
    return [line([ax, ay], [bx, by]), line([bx, ay], [ax, by])];
  },
  Z: (w, h, t) => [
    line(
      [0, t / 2],
      [w - t * 0.6, t / 2],
      [t * 0.6, h - t / 2],
      [w, h - t / 2]
    ),
  ],
};

export function glyph(char: string, w: number, h: number, t: number): string {
  return GLYPHS[char](w, h, t).flat().join('');
}

const NATURAL_WIDTH: Record<string, number> = { M: 1.3, I: 0.62 };

export const naturalWidth = (char: string) => NATURAL_WIDTH[char] ?? 1;

const share = (weights: number[], total: number, gap: number) => {
  const sum = weights.reduce((a, b) => a + b, 0);
  const free = total - gap * (weights.length - 1);
  let start = 0;
  return weights.map((weight) => {
    const size = (weight / sum) * free;
    const slot = { start, size };
    start += size + gap;
    return slot;
  });
};

// Rows and letters share the whole box: what one gains, the others give up.
export function layout(
  rows: { weight: number; letters: number[] }[],
  width: number,
  height: number,
  gap: number
): Box[][] {
  const heights = share(
    rows.map((row) => row.weight),
    height,
    gap
  );
  return rows.map((row, r) =>
    share(row.letters, width, gap).map(({ start, size }) => ({
      x: start,
      y: heights[r].start,
      w: size,
      h: heights[r].size,
    }))
  );
}
