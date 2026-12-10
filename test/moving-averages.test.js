import test from 'node:test';
import assert from 'node:assert/strict';
import { sma, ema, wma, hma, vwma } from '../src/index.js';

const near = (a, b, e = 1e-9) => assert.ok(a !== null && Math.abs(a - b) <= e, `${a} is not within ${e} of ${b}`);
const nearAll = (got, want, e) => {
  assert.equal(got.length, want.length);
  want.forEach((w, i) => (w === null ? assert.equal(got[i], null) : near(got[i], w, e)));
};

test('sma: average of the last n values, null before that', () => {
  assert.deepEqual(sma([1, 2, 3, 4, 5, 6], 3), [null, null, 2, 3, 4, 5]);
  assert.deepEqual(sma([10, 20], 1), [10, 20]);
});

test('ema: seeded with the simple average of the first n values', () => {
  // n = 3, so each new value counts 2 / (3 + 1) = 0.5.
  // seed = (10 + 11 + 12) / 3 = 11; then 13 -> 12; 15 -> 13.5; 14 -> 13.75.
  assert.deepEqual(ema([10, 11, 12, 13, 15, 14], 3), [null, null, 11, 12, 13.5, 13.75]);
  // n = 2: seed 1.5, k = 2 / 3: 3 -> 2.5, 4 -> 3.5.
  nearAll(ema([1, 2, 3, 4], 2), [null, 1.5, 2.5, 3.5]);
});

test('ema: leading nulls are skipped and kept as nulls', () => {
  assert.deepEqual(ema([null, null, 1, 2, 3, 4, 5], 3), [null, null, null, null, 2, 3, 4]);
});

test('wma: the latest value counts n times', () => {
  // n = 3, weights 3, 2, 1 (sum 6): (3*3 + 2*2 + 1*1) / 6 = 14/6; (12 + 6 + 2) / 6 = 20/6; (15 + 8 + 3) / 6 = 26/6.
  nearAll(wma([1, 2, 3, 4, 5], 3), [null, null, 14 / 6, 20 / 6, 26 / 6]);
});

test('hma: WMA(2 x WMA(n/2) - WMA(n)) over sqrt(n) values', () => {
  // n = 4 on [1, 2, 4, 7, 11, 16]: half = 2, sqrt = 2.
  // WMA(2): 5/3, 10/3, 6, 29/3, 43/3 (from the 2nd value). WMA(4): 4.5, 7.5, 11.5 (from the 4th value).
  // 2 x WMA(2) - WMA(4): 7.5, 58/3 - 7.5, 86/3 - 11.5 (from the 4th value).
  // WMA(2) of that: (2 x (58/3 - 7.5) + 7.5) / 3 and (2 x (86/3 - 11.5) + (58/3 - 7.5)) / 3.
  const a = 7.5, b = 58 / 3 - 7.5, c = 86 / 3 - 11.5;
  nearAll(hma([1, 2, 4, 7, 11, 16], 4), [null, null, null, null, (2 * b + a) / 3, (2 * c + b) / 3]);
});

test('hma (9): first value at the 11th position; follows a straight line exactly', () => {
  const line = Array.from({ length: 20 }, (_, i) => 3 * i + 7);
  const h = hma(line, 9);
  assert.equal(h.findIndex((x) => x !== null), 10);
  for (let i = 10; i < line.length; i++) near(h[i], line[i], 1e-9);
});

test('vwma: closes weighted by volume', () => {
  // n = 2: (10*1 + 20*3) / 4 = 17.5; (20*3 + 30*1) / 4 = 22.5.
  assert.deepEqual(vwma([10, 20, 30], [1, 3, 1], 2), [null, 17.5, 22.5]);
  // equal volumes give the simple average
  assert.deepEqual(vwma([10, 20, 30], [5, 5, 5], 2), [null, 15, 25]);
});

test('vwma: null wherever a volume in the window is missing or zero', () => {
  assert.deepEqual(vwma([10, 20, 30, 40], [1, null, 1, 1], 2), [null, null, null, 35]);
  assert.deepEqual(vwma([10, 20, 30], [1, 0, 1], 2), [null, null, null]);
});
