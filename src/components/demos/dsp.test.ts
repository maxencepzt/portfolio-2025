import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  FFT_SIZE,
  SAMPLE_RATE,
  noteAt,
  oscillator,
  spectrum,
  toHz,
  toMidi,
  type Waveform,
} from './dsp.ts';

const bin = (hz: number) => Math.round((hz * FFT_SIZE) / SAMPLE_RATE);
const analyse = (waveform: Waveform, hz: number) =>
  spectrum(oscillator(waveform, hz, FFT_SIZE));
const levelAt = (db: Float64Array, hz: number) =>
  Math.max(...db.subarray(bin(hz) - 1, bin(hz) + 2));
const near = (actual: number, expected: number, tolerance: number) =>
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `${actual} is not within ${tolerance} of ${expected}`
  );

// Hann loses up to 1.42 dB when a partial falls between two bins.
const SCALLOPING = 1.5;

test('a 1 kHz sine peaks in its bin, at its level', () => {
  const db = spectrum(
    oscillator('sine', 1000, FFT_SIZE).map((sample) => sample / 2)
  );
  near(db.indexOf(Math.max(...db)), bin(1000), 1);
  near(levelAt(db, 1000), -6, SCALLOPING);
});

test('saw harmonics fall as 1/k', () => {
  const db = analyse('saw', 110);
  near(levelAt(db, 220) - levelAt(db, 110), -6, SCALLOPING);
  near(levelAt(db, 330) - levelAt(db, 110), -9.5, SCALLOPING);
});

test('square has odd harmonics only', () => {
  const db = analyse('square', 1000);
  near(levelAt(db, 3000) - levelAt(db, 1000), -9.5, SCALLOPING);
  for (const even of [2000, 4000, 6000]) assert.ok(levelAt(db, even) < -80);
});

test('a high saw shows no aliasing between its harmonics', () => {
  const db = analyse('saw', 3700);
  for (let hz = 1850; hz < 22_000; hz += 3700)
    assert.ok(levelAt(db, hz) < -90, `${hz} Hz: ${levelAt(db, hz)} dB`);
});

test('notes and cents', () => {
  assert.deepEqual(noteAt(440, 'en'), { name: 'A4', cents: 0 });
  assert.deepEqual(noteAt(440, 'fr'), { name: 'La3', cents: 0 });
  assert.deepEqual(noteAt(446, 'en'), { name: 'A4', cents: 23 });
  assert.equal(noteAt(277.18, 'fr').name, 'Do♯3');
  near(toHz(toMidi(1234)), 1234, 1e-9);
});
