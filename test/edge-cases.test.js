import test from 'node:test';
import assert from 'node:assert/strict';
import { sma, ema, wma, hma, rsi, stochRsi, macd, momentum, stochastic, cci, adx, williamsR, ultimate, awesome, bullBear, ichimokuBase, vwma } from '../src/index.js';

const allNull = (a, n) => { assert.equal(a.length, n); assert.ok(a.every((x) => x === null), JSON.stringify(a)); };
const seq = (n) => Array.from({ length: n }, (_, i) => 100 + ((i * 7) % 11));

test('empty input gives empty output', () => {
  assert.deepEqual(sma([], 3), []);
  assert.deepEqual(ema([], 3), []);
  assert.deepEqual(wma([], 3), []);
  assert.deepEqual(hma([], 9), []);
  assert.deepEqual(rsi([]), []);
  assert.deepEqual(stochRsi([]), { k: [], d: [] });
  assert.deepEqual(macd([]), { macd: [], signal: [] });
  assert.deepEqual(momentum([]), []);
  assert.deepEqual(stochastic([], [], []), { k: [], d: [] });
  assert.deepEqual(cci([], [], []), []);
  assert.deepEqual(adx([], [], []), { adx: [], pdi: [], mdi: [] });
  assert.deepEqual(williamsR([], [], []), []);
  assert.deepEqual(ultimate([], [], []), []);
  assert.deepEqual(awesome([], []), []);
  assert.deepEqual(bullBear([], [], []), []);
  assert.deepEqual(ichimokuBase([], []), []);
  assert.deepEqual(vwma([], []), []);
});

test('too few values: an array of nulls of the same length', () => {
  allNull(sma([1, 2], 3), 2);
  allNull(ema([1, 2], 3), 2);
  allNull(wma([1, 2], 3), 2);
  allNull(hma(seq(10), 9), 10);        // needs 11
  allNull(rsi(seq(14), 14), 14);       // needs 15
  allNull(momentum(seq(10), 10), 10);  // needs 11
  const s = stochRsi(seq(29)); allNull(s.k, 29); allNull(s.d, 29); // K needs 30
  const m = macd(seq(25)); allNull(m.macd, 25); allNull(m.signal, 25); // needs 26
});

test('exactly enough values: one result at the end', () => {
  assert.equal(sma([1, 2, 3], 3).at(-1), 2);
  assert.equal(ema([1, 2, 3], 3).at(-1), 2);
  assert.notEqual(hma(seq(11), 9).at(-1), null);
  assert.notEqual(rsi(seq(15), 14).at(-1), null);
  assert.notEqual(momentum(seq(11), 10).at(-1), null);
  assert.notEqual(macd(seq(26)).macd.at(-1), null);
  assert.equal(macd(seq(26)).signal.at(-1), null); // the signal line needs 34
  assert.notEqual(macd(seq(34)).signal.at(-1), null);
});

test('too few bars: nulls of the same length', () => {
  const c = seq(13), h = c.map((x) => x + 1), l = c.map((x) => x - 1);
  const st = stochastic(h, l, c); allNull(st.k, 13); allNull(st.d, 13);
  allNull(williamsR(h, l, c), 13);
  allNull(cci(h, l, c), 13);
  allNull(ultimate(h, l, c), 13);
  allNull(awesome(h, l), 13);
  allNull(ichimokuBase(h, l), 13);
  allNull(vwma(c, c), 13);
  allNull(bullBear(h.slice(0, 12), l.slice(0, 12), c.slice(0, 12)), 12);
});

test('adx: nothing at all (not even +DI and -DI) with fewer than 2 x n bars', () => {
  const c = seq(28), h = c.map((x) => x + 1), l = c.map((x) => x - 1);
  const short = adx(h.slice(0, 27), l.slice(0, 27), c.slice(0, 27));
  allNull(short.adx, 27); allNull(short.pdi, 27); allNull(short.mdi, 27);
  const enough = adx(h, l, c);
  assert.notEqual(enough.adx[27], null);
  assert.equal(enough.adx[26], null);
  assert.notEqual(enough.pdi[14], null);
});

test('ema and wma: an all-null series stays null; leading non-finite values are treated as a gap', () => {
  allNull(ema([null, null, null], 2), 3);
  allNull(wma([null, null, null], 2), 3);
  assert.deepEqual(ema([NaN, 1, 2, 3], 2).map((x) => (x === null ? null : +x.toFixed(9))), [null, null, 1.5, 2.5]);
  assert.deepEqual(ema([undefined, Infinity, 1, 2], 2), [null, null, null, 1.5]);
});

test('non-finite values inside a series are not filtered: they carry through to later results', () => {
  assert.deepEqual(sma([1, NaN, 3, 4], 2), [null, NaN, NaN, NaN]);
  assert.deepEqual(ema([1, 2, NaN, 4, 5], 2), [null, 1.5, NaN, NaN, NaN]);
  assert.deepEqual(rsi([1, 2, NaN, 4, 5, 6], 3), [null, null, null, NaN, NaN, NaN]);
  assert.deepEqual(momentum([1, NaN, 3], 1), [null, NaN, NaN]);
  assert.deepEqual(ema([1, 2, Infinity, 4, 5], 2), [null, 1.5, Infinity, Infinity, Infinity]);
});

test('a result is never produced from a window with a gap in the smoothed stochastics', () => {
  // The 14-bar range is zero for the first 16 bars (flat), then prices move.
  const c = [...new Array(16).fill(50), 51, 52, 51, 53, 54, 53, 55];
  const st = stochastic(c, c, c, 14, 3, 3);
  assert.equal(st.k[15], null);                       // zero range
  assert.equal(st.k[16], null);                       // raw value exists, but the two before it do not
  assert.equal(st.k[17], null);
  assert.notEqual(st.k[18], null);                    // three raw values in a row
  assert.equal(st.d[19], null);
  assert.notEqual(st.d[20], null);                    // three %K values in a row
});
