import { test } from 'node:test';
import assert from 'node:assert/strict';
import { glyph, layout } from './lettering.ts';

test('rows and letters always fill the box exactly', () => {
  const boxes = layout(
    [
      { weight: 1, letters: [1.3, 3, 1] },
      { weight: 2.5, letters: [1, 0.62] },
    ],
    1000,
    600,
    10
  );
  for (const row of boxes) {
    const last = row[row.length - 1];
    assert.ok(Math.abs(last.x + last.w - 1000) < 1e-6);
  }
  const bottom = boxes[1][0];
  assert.ok(Math.abs(bottom.y + bottom.h - 600) < 1e-6);
});

test('every letter used on the site is drawn', () => {
  for (const char of new Set('MAXENCEPOIZATCONTACT')) {
    const d = glyph(char, 90, 300, 24);
    assert.match(d, /^M/);
    assert.doesNotMatch(d, /NaN|undefined/);
  }
});
