import test from 'node:test';
import assert from 'node:assert/strict';
import { pivots } from '../src/index.js';

const near = (a, b, e = 1e-9) => assert.ok(a !== null && Math.abs(a - b) <= e, `${a} is not within ${e} of ${b}`);

// One bar: open 100, high 110, low 95, close 105. Range = 15.
const bar = { o: 100, h: 110, l: 95, c: 105 };
const p = pivots(bar);

test('pivots: classic', () => {
  // P = (110 + 95 + 105) / 3 = 310/3.
  near(p.classic.P, 310 / 3);
  near(p.classic.R1, 620 / 3 - 95);   // 2P - low = 111.67
  near(p.classic.S1, 620 / 3 - 110);  // 2P - high = 96.67
  near(p.classic.R2, 310 / 3 + 15);   // P + range
  near(p.classic.S2, 310 / 3 - 15);
  near(p.classic.R3, 110 + 2 * (310 / 3 - 95));  // high + 2 (P - low) = 126.67
  near(p.classic.S3, 95 - 2 * (110 - 310 / 3));  // low - 2 (high - P) = 81.67
  near(p.classic.R1, 111.6667, 1e-4);
  near(p.classic.S3, 81.6667, 1e-4);
});

test('pivots: Fibonacci (0.382, 0.618 and 1 x the range around the classic pivot)', () => {
  near(p.fib.P, 310 / 3);
  near(p.fib.R1, 310 / 3 + 5.73); near(p.fib.S1, 310 / 3 - 5.73);
  near(p.fib.R2, 310 / 3 + 9.27); near(p.fib.S2, 310 / 3 - 9.27);
  near(p.fib.R3, 310 / 3 + 15); near(p.fib.S3, 310 / 3 - 15);
});

test('pivots: Camarilla (close plus or minus 1.1 x range / 12, / 6, / 4)', () => {
  near(p.cam.R1, 106.375); near(p.cam.S1, 103.625);
  near(p.cam.R2, 107.75); near(p.cam.S2, 102.25);
  near(p.cam.R3, 109.125); near(p.cam.S3, 100.875);
  near(p.cam.P, 310 / 3);
});

test('pivots: Woodie (the close counts twice)', () => {
  // P = (110 + 95 + 2 x 105) / 4 = 103.75.
  assert.equal(p.woodie.P, 103.75);
  assert.equal(p.woodie.R1, 112.5); assert.equal(p.woodie.S1, 97.5);
  assert.equal(p.woodie.R2, 118.75); assert.equal(p.woodie.S2, 88.75);
  assert.equal(p.woodie.R3, 127.5); assert.equal(p.woodie.S3, 82.5);
});

test('pivots: DeMark depends on whether the close is above, below or at the open', () => {
  // close > open: X = 2 x 110 + 95 + 105 = 420.
  assert.deepEqual(p.dm, { R1: 115, P: 105, S1: 100 });
  // close < open: X = 110 + 2 x 95 + 105 = 405.
  assert.deepEqual(pivots({ ...bar, o: 108 }).dm, { R1: 107.5, P: 101.25, S1: 92.5 });
  // close = open: X = 110 + 95 + 2 x 105 = 415.
  assert.deepEqual(pivots({ ...bar, o: 105 }).dm, { R1: 112.5, P: 103.75, S1: 97.5 });
});

test('pivots: no DeMark levels without a finite open; the others are unaffected', () => {
  for (const o of [null, undefined, NaN, Infinity]) {
    const q = pivots({ o, h: 110, l: 95, c: 105 });
    assert.equal(q.dm, null);
    assert.deepEqual(q.classic, p.classic);
  }
  assert.equal(pivots({ h: 110, l: 95, c: 105 }).dm, null);
});

test('pivots: levels are in order, R3 highest to S3 lowest', () => {
  for (const k of ['classic', 'fib', 'cam', 'woodie']) {
    const { R3, R2, R1, S1, S2, S3 } = p[k];
    assert.ok(R3 > R2 && R2 > R1 && R1 > S1 && S1 > S2 && S2 > S3, k);
  }
});
