import test from 'node:test';
import assert from 'node:assert/strict';
import { rsi, stochRsi, macd, momentum, sma, ema } from '../src/index.js';

const near = (a, b, e = 1e-9) => assert.ok(a !== null && Math.abs(a - b) <= e, `${a} is not within ${e} of ${b}`);

test("rsi: Wilder's smoothing, worked step by step on a short series (n = 3)", () => {
  // Changes: +1, -1, +2, -1, +2.
  // Index 3: average gain = (1 + 0 + 2) / 3 = 1, average loss = 1/3, RS = 3, RSI = 100 - 100/4 = 75.
  // Index 4 (-1): gain = (1*2 + 0) / 3 = 2/3, loss = ((1/3)*2 + 1) / 3 = 5/9, RS = 1.2, RSI = 100 - 100/2.2.
  // Index 5 (+2): gain = ((2/3)*2 + 2) / 3 = 10/9, loss = ((5/9)*2 + 0) / 3 = 10/27, RS = 3, RSI = 75.
  const r = rsi([10, 11, 10, 12, 11, 13], 3);
  assert.deepEqual(r.slice(0, 3), [null, null, null]);
  near(r[3], 75);
  near(r[4], 100 - 100 / 2.2);
  near(r[5], 75);
});

test('rsi (14): a 16-close series worked by hand', () => {
  // Over the first 14 changes the gains add up to 3.34 and the losses to 1.40:
  // RS = 3.34 / 1.40, RSI = 100 - 100 / (1 + RS) = 70.464...
  // The next change is -0.28: gain = (3.34/14 x 13) / 14, loss = (0.10 x 13 + 0.28) / 14 = 1.58/14, RSI = 66.2496...
  const closes = [44.34, 44.09, 44.15, 43.61, 44.33, 44.83, 45.10, 45.42, 45.84, 46.08, 45.89, 46.03, 45.61, 46.28, 46.28, 46.00];
  const r = rsi(closes);
  assert.equal(r.length, closes.length);
  assert.equal(r[13], null);
  near(r[14], 100 - 100 / (1 + 3.34 / 1.4), 1e-9);
  near(r[14], 70.4641, 1e-4);
  const g = ((3.34 / 14) * 13) / 14, l = 1.58 / 14;
  near(r[15], 100 - 100 / (1 + g / l), 1e-9);
  near(r[15], 66.2496, 1e-4);
});

test('rsi: 100 when there are no falls, 0 when there are no rises, 50 when nothing moves', () => {
  const up = Array.from({ length: 16 }, (_, i) => i + 1);
  assert.equal(rsi(up, 14).at(-1), 100);
  assert.equal(rsi([...up].reverse(), 14).at(-1), 0);
  assert.equal(rsi(new Array(20).fill(5), 14).at(-1), 50);
});

test('stochRsi: position of the RSI in its own range, then two simple averages', () => {
  // RSI (3) of this series is [-, -, -, 75, 54.5454..., 75] (see the test above).
  // Over 2 periods: index 4 is the lowest of (75, 54.54) -> 0; index 5 is the highest of (54.54, 75) -> 100.
  // K over 1 = the same; D over 2 at index 5 = (0 + 100) / 2 = 50.
  const s = stochRsi([10, 11, 10, 12, 11, 13], { rsiN: 3, stochN: 2, k: 1, d: 2 });
  assert.deepEqual(s.k, [null, null, null, null, 0, 100]);
  assert.deepEqual(s.d, [null, null, null, null, null, 50]);
});

test('stochRsi (3, 3, 14, 14): K needs 30 closes, D needs 32; both stay within 0 to 100', () => {
  const v = Array.from({ length: 60 }, (_, i) => 100 + 10 * Math.sin(i / 3) + i / 10);
  const s = stochRsi(v);
  assert.equal(s.k.length, 60);
  assert.equal(s.d.length, 60);
  assert.equal(s.k.findIndex((x) => x !== null), 29);
  assert.equal(s.d.findIndex((x) => x !== null), 31);
  assert.ok(s.k.every((x) => x === null || (x >= 0 && x <= 100)));
  assert.ok(s.d.every((x) => x === null || (x >= 0 && x <= 100)));
  // D is the 3-period simple average of K
  near(s.d[40], (s.k[38] + s.k[39] + s.k[40]) / 3);
});

test('stochRsi: all null when the RSI does not move (zero range)', () => {
  const up = Array.from({ length: 50 }, (_, i) => i + 1); // RSI is 100 throughout
  const s = stochRsi(up);
  assert.ok(s.k.every((x) => x === null));
  assert.ok(s.d.every((x) => x === null));
});

test('macd: fast EMA minus slow EMA, signal = EMA of that (2, 3, 2 by hand)', () => {
  // EMA(2) of 1..6: 1.5, 2.5, 3.5, 4.5, 5.5 (from the 2nd value). EMA(3): 2, 3, 4, 5 (from the 3rd).
  // MACD = 0.5 from the 3rd value; its EMA(2) = 0.5 from the 4th.
  const m = macd([1, 2, 3, 4, 5, 6], 2, 3, 2);
  assert.deepEqual(m.macd.slice(0, 2), [null, null]);
  for (let i = 2; i < 6; i++) near(m.macd[i], 0.5);
  assert.deepEqual(m.signal.slice(0, 3), [null, null, null]);
  for (let i = 3; i < 6; i++) near(m.signal[i], 0.5);
});

test('macd (12, 26, 9): lengths, first values, sign', () => {
  const up = Array.from({ length: 60 }, (_, i) => 100 + i);
  const down = [...up].reverse();
  const a = macd(up), b = macd(down);
  assert.deepEqual(Object.keys(a), ['macd', 'signal']);
  assert.equal(a.macd.length, 60);
  assert.equal(a.signal.length, 60);
  assert.equal(a.macd.findIndex((x) => x !== null), 25);
  assert.equal(a.signal.findIndex((x) => x !== null), 33);
  assert.ok(a.macd.slice(25).every((x) => x > 0), 'positive while prices rise');
  assert.ok(b.macd.slice(25).every((x) => x < 0), 'negative while prices fall');
  // by definition
  const e12 = ema(up, 12), e26 = ema(up, 26);
  near(a.macd[59], e12[59] - e26[59]);
  // on a straight line the gap between the two averages is constant: (26 - 12) / 2 = 7
  near(a.macd[59], 7, 1e-9);
  near(a.signal[59], 7, 1e-9);
});

test('momentum: value minus the value n positions earlier', () => {
  assert.deepEqual(momentum([1, 2, 4, 8, 16], 2), [null, null, 3, 6, 12]);
  assert.equal(momentum([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 15]).at(-1), 13);
  assert.equal(momentum([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]).every((x) => x === null), true);
});

test('sma and ema agree on a constant series', () => {
  const flat = new Array(10).fill(7);
  assert.deepEqual(sma(flat, 4).slice(3), ema(flat, 4).slice(3));
});
