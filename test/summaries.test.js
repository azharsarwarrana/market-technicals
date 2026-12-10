import test from 'node:test';
import assert from 'node:assert/strict';
import { technicals, hlTechnicals, MA_SET, HULL, sma, ema, rsi } from '../src/index.js';

const near = (a, b, e = 1e-9) => assert.ok(a !== null && Math.abs(a - b) <= e, `${a} is not within ${e} of ${b}`);
const day = (i) => new Date(Date.UTC(2024, 0, 1 + i)).toISOString().slice(0, 10);
const find = (rows, key) => rows.find((r) => r.key === key);

test('constants', () => {
  assert.deepEqual(MA_SET, [5, 10, 20, 30, 50, 100, 200]);
  assert.equal(HULL, 9);
});

test('technicals: rows, latest values and readings on a steadily rising series', () => {
  const pts = Array.from({ length: 250 }, (_, i) => [day(i), 100 + i]);
  const t = technicals(pts);
  assert.equal(t.n, 250);
  assert.deepEqual(t.osc.map((r) => r.key), ['rsi', 'stochrsi', 'macd', 'mom']);
  assert.deepEqual(t.ma.map((r) => r.key), ['sma5', 'sma10', 'sma20', 'sma30', 'sma50', 'sma100', 'sma200', 'ema5', 'ema10', 'ema20', 'ema30', 'ema50', 'ema100', 'ema200', 'hma9']);
  assert.deepEqual([find(t.osc, 'rsi').value, find(t.osc, 'rsi').reading], [100, 'Above 70']);
  assert.deepEqual([find(t.osc, 'stochrsi').value, find(t.osc, 'stochrsi').reading], [null, '']); // the RSI never moves
  assert.deepEqual([find(t.osc, 'mom').value, find(t.osc, 'mom').reading], [10, 'Positive']);
  near(find(t.osc, 'macd').value, 7); near(find(t.osc, 'macd').signal, 7);
  // the latest close is 349; the 5-period average is 347, the 200-period average 249.5
  assert.equal(find(t.ma, 'sma5').value, 347);
  near(find(t.ma, 'sma5').diff, (349 / 347 - 1) * 100);
  assert.equal(find(t.ma, 'sma200').value, 249.5);
  near(find(t.ma, 'hma9').value, 349, 1e-9);
  assert.equal(t.total, 15);
  assert.ok(t.above >= 14 && t.above + t.below <= 15);
  assert.ok(t.osc.every((r) => r.need <= 0) && t.ma.every((r) => r.need <= 0));
});

test('technicals: the values are the last ones of the series functions', () => {
  const pts = Array.from({ length: 120 }, (_, i) => [day(i), 100 + 10 * Math.sin(i / 5) + i / 20]);
  const v = pts.map((p) => p[1]);
  const t = technicals(pts);
  assert.equal(find(t.osc, 'rsi').value, rsi(v, 14).at(-1));
  assert.equal(find(t.ma, 'sma50').value, sma(v, 50).at(-1));
  assert.equal(find(t.ma, 'ema100').value, ema(v, 100).at(-1));
  assert.equal(find(t.ma, 'sma200').value, null);
  assert.equal(find(t.ma, 'sma200').need, 80);
  assert.equal(t.total, 13); // all but the two 200-period averages
  assert.equal(t.above + t.below, 13);
  assert.match(find(t.osc, 'macd').reading, /^(Above|Below|On) its signal line$/);
});

test('technicals: with 10 points, each row says how many more are needed', () => {
  const t = technicals(Array.from({ length: 10 }, (_, i) => [day(i), 100 + i]));
  assert.deepEqual(t.osc.map((r) => [r.key, r.value, r.need]), [['rsi', null, 5], ['stochrsi', null, 20], ['macd', null, 16], ['mom', null, 1]]);
  assert.equal(find(t.ma, 'sma200').need, 190);
  assert.equal(find(t.ma, 'hma9').need, 1);
  assert.equal(find(t.ma, 'sma10').value, 104.5);
  assert.equal(t.total, 4); // the 5- and 10-period simple and exponential averages
  assert.equal(t.above, 4);
});

test('technicals: no points', () => {
  const t = technicals([]);
  assert.equal(t.n, 0);
  assert.ok(t.osc.every((r) => r.value === null && r.reading === ''));
  assert.ok(t.ma.every((r) => r.value === null && r.diff === null));
  assert.deepEqual([t.above, t.below, t.total], [0, 0, 0]);
});

const risingBars = (n, v = 1000) => Array.from({ length: n }, (_, i) => ({ d: day(i), o: 99 + i, h: 102 + i, l: 97 + i, c: 100 + i, v }));

test('hlTechnicals: seven oscillators and two lines with 60 bars', () => {
  const t = hlTechnicals(risingBars(60));
  assert.equal(t.n, 60);
  assert.deepEqual(t.osc.map((r) => r.key), ['stoch', 'cci', 'adx', 'willr', 'uo', 'ao', 'bbp']);
  assert.ok(t.osc.every((r) => r.value !== null && r.need <= 0));
  assert.deepEqual(t.lines.map((r) => r.key), ['kijun', 'vwma']);
  // Close 3 above the 14-bar low of the range (16 above the lowest low, range 18): %K = 16 / 18.
  near(find(t.osc, 'stoch').value, 1600 / 18);
  assert.equal(find(t.osc, 'stoch').reading, 'Above 80');
  near(find(t.osc, 'willr').value, -200 / 18);
  assert.equal(find(t.osc, 'willr').reading, 'Above −20'); // a true minus sign
  near(find(t.osc, 'adx').value, 100);
  assert.equal(find(t.osc, 'adx').reading, 'Above 25');
  assert.equal(find(t.osc, 'adx').mdi, 0);
  assert.equal(find(t.osc, 'ao').reading, 'Positive');
  assert.equal(find(t.osc, 'bbp').reading, 'Positive');
  // Ichimoku base: (highest high 161 + lowest low 131) / 2 = 146; VWMA with equal volumes = 20-bar average 149.5
  assert.equal(find(t.lines, 'kijun').value, 146);
  near(find(t.lines, 'vwma').value, 149.5);
  near(find(t.lines, 'vwma').diff, (159 / 149.5 - 1) * 100);
});

test('hlTechnicals: with 10 bars, each row says how many more are needed', () => {
  const t = hlTechnicals(risingBars(10));
  assert.deepEqual(t.osc.map((r) => [r.key, r.need]), [['stoch', 6], ['cci', 10], ['adx', 18], ['willr', 4], ['uo', 19], ['ao', 24], ['bbp', 3]]);
  assert.ok(t.osc.every((r) => r.value === null && r.reading === ''));
  assert.deepEqual(t.lines.map((r) => [r.key, r.value, r.need]), [['kijun', null, 16]]);
});

test('hlTechnicals: no VWMA line unless the last 20 bars all have a volume', () => {
  assert.equal(hlTechnicals(risingBars(60, null)).lines.length, 1);
  const b = risingBars(60); b[45].v = 0;
  assert.equal(hlTechnicals(b).lines.length, 1);
  b[45].v = 10; b[5].v = null; // an old gap does not matter
  assert.equal(hlTechnicals(b).lines.length, 2);
});

test('hlTechnicals: no bars', () => {
  const t = hlTechnicals([]);
  assert.equal(t.n, 0);
  assert.ok(t.osc.every((r) => r.value === null));
  assert.deepEqual(t.lines.map((r) => r.value), [null]);
});
