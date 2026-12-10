import test from 'node:test';
import assert from 'node:assert/strict';
import { stochastic, cci, adx, williamsR, ultimate, awesome, bullBear, ichimokuBase } from '../src/index.js';

const near = (a, b, e = 1e-9) => assert.ok(a !== null && Math.abs(a - b) <= e, `${a} is not within ${e} of ${b}`);

// Five bars used for the hand-worked checks below.
const H = [10, 12, 14, 13, 15];
const L = [8, 9, 11, 10, 12];
const C = [9, 11, 13, 11, 14];

test('stochastic: raw %K, then smoothed (n = 3, k = 2, d = 2)', () => {
  // Raw: index 2: low 8, high 14 -> (13 - 8) / 6 = 83.33; index 3: low 9, high 14 -> (11 - 9) / 5 = 40;
  // index 4: low 10, high 15 -> (14 - 10) / 5 = 80.
  const raw = stochastic(H, L, C, 3, 1, 1);
  assert.deepEqual(raw.k.slice(0, 2), [null, null]);
  near(raw.k[2], 500 / 6); near(raw.k[3], 40); near(raw.k[4], 80);
  assert.deepEqual(raw.d, raw.k);
  // K over 2: (83.33 + 40) / 2, (40 + 80) / 2 = 60. D over 2: the average of those.
  const s = stochastic(H, L, C, 3, 2, 2);
  assert.deepEqual(s.k.slice(0, 3), [null, null, null]);
  near(s.k[3], (500 / 6 + 40) / 2); near(s.k[4], 60);
  assert.deepEqual(s.d.slice(0, 4), [null, null, null, null]);
  near(s.d[4], ((500 / 6 + 40) / 2 + 60) / 2);
});

test('stochastic (14, 3, 3): %K needs 16 bars, %D needs 18', () => {
  const c = Array.from({ length: 30 }, (_, i) => 100 + 5 * Math.sin(i / 2));
  const s = stochastic(c.map((x) => x + 1), c.map((x) => x - 1), c);
  assert.equal(s.k.findIndex((x) => x !== null), 15);
  assert.equal(s.d.findIndex((x) => x !== null), 17);
});

test('stochastic: null when the high-low range is zero', () => {
  const flat = new Array(20).fill(5);
  assert.ok(stochastic(flat, flat, flat).k.every((x) => x === null));
});

test('williamsR: (highest high - close) / range x -100 (n = 3)', () => {
  // index 2: (14 - 13) / 6; index 3: (14 - 11) / 5; index 4: (15 - 14) / 5.
  const w = williamsR(H, L, C, 3);
  assert.deepEqual(w.slice(0, 2), [null, null]);
  near(w[2], -100 / 6); near(w[3], -60); near(w[4], -20);
  // always the raw stochastic minus 100
  const raw = stochastic(H, L, C, 3, 1, 1).k;
  for (let i = 2; i < 5; i++) near(w[i], raw[i] - 100);
});

test('cci: typical price against its average, in units of 0.015 x mean deviation (n = 3)', () => {
  // Typical prices: 9, 32/3, 38/3. Mean = 97/9. Mean deviation = (16/9 + 1/9 + 17/9) / 3 = 34/27.
  // CCI = (38/3 - 97/9) / (0.015 x 34/27) = (17/9) / (0.51/27) = 100.
  const x = cci(H, L, C, 3);
  assert.deepEqual(x.slice(0, 2), [null, null]);
  near(x[2], 100, 1e-9);
  // index 3: typical prices 32/3, 38/3, 34/3: mean = 104/9, deviations 8/9, 10/9, 2/9 -> mean deviation 20/27.
  near(x[3], (34 / 3 - 104 / 9) / (0.015 * (20 / 27)), 1e-9);
});

test('cci: 0 on a flat series; null before n bars (default 20)', () => {
  const flat = new Array(25).fill(5);
  const x = cci(flat, flat, flat);
  assert.equal(x[18], null);
  assert.equal(x[19], 0);
  assert.equal(x[24], 0);
});

test("adx: Wilder's sums and smoothing, worked by hand (n = 2)", () => {
  // Bar 1: true range 3, +DM 2, -DM 0.   Bar 2: TR 3, +DM 2, -DM 0.
  //   Sums at bar 2: TR 6, +DM 4, -DM 0 -> +DI 66.67, -DI 0, DX 100.
  // Bar 3: TR 3, +DM 0, -DM 1. Smoothed: TR 6 - 3 + 3 = 6, +DM 4 - 2 = 2, -DM 1 -> +DI 33.33, -DI 16.67, DX 33.33.
  //   ADX at bar 3 = (100 + 33.33) / 2 = 66.67.
  // Bar 4: TR 4, +DM 2, -DM 0. Smoothed: TR 6 - 3 + 4 = 7, +DM 2 - 1 + 2 = 3, -DM 0.5 -> +DI 300/7, -DI 50/7,
  //   DX = 100 x (250/7) / (350/7) = 71.43. ADX = (66.67 + 71.43) / 2.
  const a = adx(H, L, C, 2);
  assert.deepEqual(a.pdi.slice(0, 2), [null, null]);
  assert.deepEqual(a.adx.slice(0, 3), [null, null, null]);
  near(a.pdi[2], 400 / 6); near(a.mdi[2], 0);
  near(a.pdi[3], 200 / 6); near(a.mdi[3], 100 / 6);
  near(a.adx[3], (100 + 100 / 3) / 2);
  near(a.pdi[4], 300 / 7); near(a.mdi[4], 50 / 7);
  near(a.adx[4], ((100 + 100 / 3) / 2 + 500 / 7) / 2);
});

test('adx (14): +DI and -DI from the 15th bar, ADX from the 28th; a steady rise reads 100', () => {
  const c = Array.from({ length: 40 }, (_, i) => 100 + i);
  const a = adx(c.map((x) => x + 1), c.map((x) => x - 1), c);
  assert.equal(a.pdi.findIndex((x) => x !== null), 14);
  assert.equal(a.mdi.findIndex((x) => x !== null), 14);
  assert.equal(a.adx.findIndex((x) => x !== null), 27);
  near(a.adx[39], 100);
  assert.equal(a.mdi[39], 0);
  assert.ok(a.pdi[39] > 0);
});

test('ultimate: buying pressure over true range on three spans, weights 4, 2, 1 (spans 1, 2, 3)', () => {
  // Buying pressure / true range: bar 1: 2 / 3; bar 2: 2 / 3; bar 3: 1 / 3; bar 4: 3 / 4.
  // Index 3: averages 1/3, 3/6, 5/9 -> 100 x (4/3 + 1 + 5/9) / 7.
  // Index 4: averages 3/4, 4/7, 6/10 -> 100 x (3 + 8/7 + 0.6) / 7.
  const u = ultimate(H, L, C, 1, 2, 3);
  assert.deepEqual(u.slice(0, 3), [null, null, null]);
  near(u[3], (100 * (4 / 3 + 1 + 5 / 9)) / 7);
  near(u[4], (100 * (3 + 8 / 7 + 0.6)) / 7);
});

test('ultimate (7, 14, 28): first value at the 29th bar', () => {
  const c = Array.from({ length: 35 }, (_, i) => 100 + 5 * Math.sin(i / 2));
  const u = ultimate(c.map((x) => x + 1), c.map((x) => x - 1), c);
  assert.equal(u.findIndex((x) => x !== null), 28);
  assert.ok(u.slice(28).every((x) => x >= 0 && x <= 100));
});

test('awesome: 5-period average of the midpoint minus its 34-period average', () => {
  // Midpoints 0, 1, 2, ...: the 5-period average is i - 2, the 34-period average is i - 16.5, so the gap is 14.5.
  const mid = Array.from({ length: 40 }, (_, i) => i);
  const a = awesome(mid.map((x) => x + 1), mid.map((x) => x - 1));
  assert.equal(a.length, 40);
  assert.equal(a.findIndex((x) => x !== null), 33);
  for (let i = 33; i < 40; i++) near(a[i], 14.5);
});

test('bullBear: (high - EMA) + (low - EMA) (n = 3)', () => {
  // EMA(3) of 1..5 is 2, 3, 4 from the 3rd value.
  // index 2: (5 - 2) + (2 - 2) = 3; index 3: (6 - 3) + (3 - 3) = 3; index 4: (8 - 4) + (3 - 4) = 3.
  assert.deepEqual(bullBear([2, 3, 5, 6, 8], [0, 1, 2, 3, 3], [1, 2, 3, 4, 5], 3), [null, null, 3, 3, 3]);
});

test('ichimokuBase: midpoint of the highest high and lowest low (n = 3)', () => {
  // index 2: (14 + 8) / 2; index 3: (14 + 9) / 2; index 4: (15 + 10) / 2.
  assert.deepEqual(ichimokuBase(H, L, 3), [null, null, 11, 11.5, 12.5]);
  const flat = new Array(30).fill(4);
  assert.equal(ichimokuBase(flat, flat).findIndex((x) => x !== null), 25);
});
