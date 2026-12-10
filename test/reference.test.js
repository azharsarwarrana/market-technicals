// Optional cross-check against the "technicalindicators" package (https://www.npmjs.com/package/technicalindicators).
// It is not a dependency. The checks run when that package can be found, for example after
//   npm install --no-save technicalindicators
// and are skipped otherwise.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { sma, ema, wma, rsi, macd, stochRsi, stochastic, cci, adx, williamsR, awesome, ichimokuBase } from '../src/index.js';

let ti = null;
try { ti = createRequire(import.meta.url)('technicalindicators'); } catch { /* not installed */ }
const skip = ti ? false : 'the technicalindicators package is not installed';

// 320 made-up bars from a fixed pseudo-random walk, so every run sees the same data.
let seed = 3;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const c = [], h = [], l = [];
for (let i = 0, x = 100; i < 320; i++) {
  x *= 1 + (rnd() - 0.5) * 0.04;
  c.push(+x.toFixed(4)); h.push(+(x * (1 + rnd() * 0.01)).toFixed(4)); l.push(+(x * (1 - rnd() * 0.01)).toFixed(4));
}

// Lines the results up at their ends and compares every value both have. Returns how many were compared.
function sameTail(ours, theirs, tolerance, least) {
  const mine = ours.filter((x) => x !== null), other = theirs.filter((x) => x !== undefined && x !== null);
  const n = Math.min(mine.length, other.length);
  assert.ok(n >= least, `only ${n} values to compare`);
  let worst = 0;
  for (let i = 1; i <= n; i++) worst = Math.max(worst, Math.abs(mine[mine.length - i] - other[other.length - i]));
  assert.ok(worst <= tolerance, `largest difference ${worst} is above ${tolerance}`);
  return n;
}

test('reference: SMA (20), EMA (20 and 200), WMA (9)', { skip }, () => {
  sameTail(sma(c, 20), ti.SMA.calculate({ period: 20, values: c }), 1e-8, 300);
  sameTail(ema(c, 20), ti.EMA.calculate({ period: 20, values: c }), 1e-8, 300);
  sameTail(ema(c, 200), ti.EMA.calculate({ period: 200, values: c }), 1e-8, 120);
  sameTail(wma(c, 9), ti.WMA.calculate({ period: 9, values: c }), 1e-8, 300);
});

test('reference: RSI (14) (the other package rounds to 2 decimals)', { skip }, () => {
  sameTail(rsi(c, 14), ti.RSI.calculate({ period: 14, values: c }), 0.006, 300);
});

test('reference: MACD (12, 26, 9) and its signal line', { skip }, () => {
  const r = ti.MACD.calculate({ values: c, fastPeriod: 12, slowPeriod: 26, signalPeriod: 9, SimpleMAOscillator: false, SimpleMASignal: false });
  const m = macd(c);
  sameTail(m.macd, r.map((x) => x.MACD), 1e-8, 290);
  sameTail(m.signal, r.map((x) => x.signal), 1e-8, 280);
});

test('reference: Stochastic RSI (3, 3, 14, 14) (the other package works from its rounded RSI)', { skip }, () => {
  const r = ti.StochasticRSI.calculate({ values: c, rsiPeriod: 14, stochasticPeriod: 14, kPeriod: 3, dPeriod: 3 });
  const s = stochRsi(c);
  sameTail(s.k, r.map((x) => x.k), 0.1, 280);
  sameTail(s.d, r.map((x) => x.d), 0.1, 280);
});

test('reference: Stochastic (14) raw %K and its 3-period average', { skip }, () => {
  // The other package returns the raw %K, so ours is asked for k = 1.
  const r = ti.Stochastic.calculate({ high: h, low: l, close: c, period: 14, signalPeriod: 3 });
  const s = stochastic(h, l, c, 14, 1, 3);
  sameTail(s.k, r.map((x) => x.k), 1e-8, 300);
  sameTail(s.d, r.map((x) => x.d), 1e-8, 300);
});

test('reference: CCI (20), Williams %R (14), Awesome Oscillator', { skip }, () => {
  sameTail(cci(h, l, c, 20), ti.CCI.calculate({ high: h, low: l, close: c, period: 20 }), 1e-6, 300);
  sameTail(williamsR(h, l, c, 14), ti.WilliamsR.calculate({ high: h, low: l, close: c, period: 14 }), 1e-8, 300);
  sameTail(awesome(h, l), ti.AwesomeOscillator.calculate({ high: h, low: l, fastPeriod: 5, slowPeriod: 34 }), 1e-8, 280);
});

test('reference: ADX (14) with +DI and -DI', { skip }, () => {
  const r = ti.ADX.calculate({ high: h, low: l, close: c, period: 14 });
  const a = adx(h, l, c, 14);
  sameTail(a.adx, r.map((x) => x.adx), 1e-8, 290);
  sameTail(a.pdi, r.map((x) => x.pdi), 1e-8, 290);
  sameTail(a.mdi, r.map((x) => x.mdi), 1e-8, 290);
});

test('reference: Ichimoku base line (26)', { skip }, () => {
  const r = ti.IchimokuCloud.calculate({ high: h, low: l, conversionPeriod: 9, basePeriod: 26, spanPeriod: 52, displacement: 26 });
  sameTail(ichimokuBase(h, l, 26), r.map((x) => x.base), 1e-8, 260);
});
