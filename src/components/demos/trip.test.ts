import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  ALARM_HALT,
  LEG,
  STATIONS,
  maxStopsBefore,
  positionAt,
  tripState,
  wakeStop,
} from './trip.ts';

test('the wake-up stop leaves some sleep and never precedes the start', () => {
  assert.deepEqual([1, 2, 3, 4, 8].map(maxStopsBefore), [1, 1, 2, 3, 3]);
  assert.equal(wakeStop(7, 1), 6);
  assert.equal(wakeStop(7, 3), 4);
  assert.equal(wakeStop(3, 3), 1);
  assert.equal(wakeStop(1, 3), 0);
});

test('phases follow the position', () => {
  assert.deepEqual(tripState(0, 7, 2), {
    phase: 'sleeping',
    next: 1,
    stopsLeft: 7,
  });
  assert.equal(tripState(4.99, 7, 2).phase, 'sleeping');
  assert.deepEqual(tripState(5, 7, 2), {
    phase: 'awake',
    next: 6,
    stopsLeft: 2,
  });
  assert.equal(tripState(6.5, 7, 2).stopsLeft, 1);
  assert.deepEqual(tripState(7, 7, 2), {
    phase: 'arrived',
    next: 7,
    stopsLeft: 0,
  });
  assert.equal(tripState(0, 1, 1).phase, 'awake');
});

test('the train stops at each station, longer at the wake-up stop', () => {
  assert.equal(positionAt(0, 7, 6), 0);
  assert.equal(positionAt(LEG, 7, 6), 1);
  assert.equal(positionAt(LEG + 300, 7, 6), 1);
  assert.equal(positionAt(6 * LEG + ALARM_HALT, 7, 6), 6);
  assert.equal(positionAt(7 * LEG + ALARM_HALT, 7, 6), 7);
  assert.equal(positionAt(1e6, 7, 6), 7);
});

test('the train never moves backwards', () => {
  for (let destination = 1; destination < STATIONS.length; destination++) {
    let previous = 0;
    for (let ms = 0; ms < 15000; ms += 16) {
      const position = positionAt(ms, destination, wakeStop(destination, 2));
      assert.ok(position >= previous);
      previous = position;
    }
    assert.equal(previous, destination);
  }
});
