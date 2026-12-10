// market-technicals: technical indicators for price series, in plain JavaScript with no dependencies.
//
// Two kinds of input are used:
//   - closing prices only: an array of numbers, or an ascending list of [day "YYYY-MM-DD", close] points;
//   - bars with highs and lows: separate arrays of highs, lows and closes (and volumes), or an ascending list
//     of { d, o, h, l, c, v } objects (d = day "YYYY-MM-DD", o = open, h = high, l = low, c = close, v = volume).
// Everything here is plain maths. The readings are factual ("Above 70", "Below its signal line"): there are
// no buy or sell signals. Inputs are not checked: pass finite numbers, oldest first.

// The simple moving average of the last n values, for every position that has n values before it (else null).
/**
 * Simple moving average of the last n values.
 * @param {number[]} values Numbers, oldest first.
 * @param {number} n Period.
 * @returns {(number|null)[]} Same length as values; null for the first n - 1 positions.
 */
export function sma(values, n) {
  const out = new Array(values.length).fill(null);
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    sum += values[i];
    if (i >= n) sum -= values[i - n];
    if (i >= n - 1) out[i] = sum / n;
  }
  return out;
}

// Runs fn over the part of a list after its leading nulls and puts the result back in place.
function afterNulls(values, fn) {
  const f = values.findIndex((v) => v !== null && v !== undefined && Number.isFinite(v));
  const out = new Array(values.length).fill(null);
  if (f < 0) return out;
  const part = fn(values.slice(f));
  for (let i = 0; i < part.length; i++) out[f + i] = part[i];
  return out;
}

// Exponential moving average: starts from the simple average of the first n values, then
// each new value counts 2 / (n + 1). Leading nulls are skipped.
/**
 * Exponential moving average, seeded with the simple average of the first n values.
 * @param {(number|null)[]} values Numbers, oldest first; leading nulls are skipped.
 * @param {number} n Period.
 * @returns {(number|null)[]} Same length as values; null until n values are available.
 */
export function ema(values, n) {
  return afterNulls(values, (v) => {
    const out = new Array(v.length).fill(null);
    if (v.length < n) return out;
    let e = 0;
    for (let i = 0; i < n; i++) e += v[i];
    e /= n;
    out[n - 1] = e;
    const k = 2 / (n + 1);
    for (let i = n; i < v.length; i++) { e = v[i] * k + e * (1 - k); out[i] = e; }
    return out;
  });
}

// Weighted moving average: the latest value counts n times, the one before n - 1 times, and so on.
/**
 * Linearly weighted moving average (weights n, n - 1, ... 1, newest first).
 * @param {(number|null)[]} values Numbers, oldest first; leading nulls are skipped.
 * @param {number} n Period.
 * @returns {(number|null)[]} Same length as values; null until n values are available.
 */
export function wma(values, n) {
  return afterNulls(values, (v) => {
    const out = new Array(v.length).fill(null);
    const w = (n * (n + 1)) / 2;
    for (let i = n - 1; i < v.length; i++) {
      let s = 0;
      for (let j = 0; j < n; j++) s += v[i - j] * (n - j);
      out[i] = s / w;
    }
    return out;
  });
}

// Hull moving average: WMA(2 × WMA(n/2) − WMA(n)) over √n values. Quicker to turn than the others.
/**
 * Hull moving average: WMA(2 x WMA(floor(n / 2)) - WMA(n)) over floor(sqrt(n)) values.
 * @param {number[]} values Numbers, oldest first.
 * @param {number} n Period.
 * @returns {(number|null)[]} Same length as values; the first value is at index n + floor(sqrt(n)) - 2.
 */
export function hma(values, n) {
  const half = wma(values, Math.floor(n / 2)), full = wma(values, n);
  const diff = values.map((_, i) => (half[i] !== null && full[i] !== null ? 2 * half[i] - full[i] : null));
  return wma(diff, Math.max(1, Math.floor(Math.sqrt(n))));
}

// Relative Strength Index with Wilder's smoothing: 100 − 100 / (1 + average gain / average loss).
/**
 * Relative Strength Index with Wilder's smoothing.
 * @param {number[]} values Closing prices, oldest first.
 * @param {number} [n=14] Period.
 * @returns {(number|null)[]} Same length as values, 0 to 100; null for the first n positions (all null when there are n values or fewer). 100 when there were no falls, 50 when there was no change at all.
 */
export function rsi(values, n = 14) {
  const out = new Array(values.length).fill(null);
  if (values.length <= n) return out;
  let g = 0, l = 0;
  for (let i = 1; i <= n; i++) { const d = values[i] - values[i - 1]; if (d > 0) g += d; else l -= d; }
  g /= n; l /= n;
  const val = () => (l === 0 ? (g === 0 ? 50 : 100) : 100 - 100 / (1 + g / l));
  out[n] = val();
  for (let i = n + 1; i < values.length; i++) {
    const d = values[i] - values[i - 1];
    g = (g * (n - 1) + (d > 0 ? d : 0)) / n;
    l = (l * (n - 1) + (d < 0 ? -d : 0)) / n;
    out[i] = val();
  }
  return out;
}

// Simple average over values that may start with nulls; null wherever any of the last n is missing.
function smaN(values, n) {
  const out = new Array(values.length).fill(null);
  for (let i = n - 1; i < values.length; i++) {
    let s = 0, ok = true;
    for (let j = 0; j < n; j++) { const x = values[i - j]; if (x === null || !Number.isFinite(x)) { ok = false; break; } s += x; }
    if (ok) out[i] = s / n;
  }
  return out;
}

// Stochastic RSI (3, 3, 14, 14): where the RSI sits between its lowest and highest of the last 14 periods,
// 0 to 100, averaged over 3 (K) and K averaged over 3 again (D).
/**
 * Stochastic RSI: the position of the RSI in its own recent range, smoothed.
 * @param {number[]} values Closing prices, oldest first.
 * @param {{rsiN?: number, stochN?: number, k?: number, d?: number}} [options] Periods; defaults 14, 14, 3, 3.
 * @returns {{k: (number|null)[], d: (number|null)[]}} %K and %D, 0 to 100, each the same length as values; null where the RSI range is zero or there are too few values.
 */
export function stochRsi(values, { rsiN = 14, stochN = 14, k = 3, d = 3 } = {}) {
  const r = rsi(values, rsiN);
  const st = new Array(values.length).fill(null);
  for (let i = 0; i < r.length; i++) {
    if (i - stochN + 1 < 0) continue;
    const win = r.slice(i - stochN + 1, i + 1);
    if (win.some((x) => x === null)) continue;
    const lo = Math.min(...win), hi = Math.max(...win);
    st[i] = hi > lo ? ((r[i] - lo) / (hi - lo)) * 100 : null;
  }
  const K = smaN(st, k);
  return { k: K, d: smaN(K, d) };
}

// MACD (12, 26): the 12-period EMA minus the 26-period EMA; its signal line is the 9-period EMA of that.
/**
 * MACD line and its signal line (no histogram is returned: it is macd - signal).
 * @param {number[]} values Closing prices, oldest first.
 * @param {number} [fast=12] Fast EMA period.
 * @param {number} [slow=26] Slow EMA period.
 * @param {number} [sig=9] Signal EMA period.
 * @returns {{macd: (number|null)[], signal: (number|null)[]}} Each the same length as values; macd starts at index slow - 1, signal at index slow + sig - 2.
 */
export function macd(values, fast = 12, slow = 26, sig = 9) {
  const a = ema(values, fast), b = ema(values, slow);
  const m = values.map((_, i) => (a[i] !== null && b[i] !== null ? a[i] - b[i] : null));
  const s = ema(m, sig);
  return { macd: m, signal: s };
}

// Momentum (10): the latest close minus the close 10 periods earlier.
/**
 * Momentum: each value minus the value n positions earlier.
 * @param {number[]} values Closing prices, oldest first.
 * @param {number} [n=10] Period.
 * @returns {(number|null)[]} Same length as values; null for the first n positions.
 */
export function momentum(values, n = 10) {
  return values.map((v, i) => (i >= n ? v - values[i - n] : null));
}

const last = (a) => (a.length ? a[a.length - 1] : null);
const ms = (day) => Date.parse(day + "T00:00:00Z");
const dayOf = (t) => new Date(t).toISOString().slice(0, 10);

// The last close of every week (Monday to Sunday) or month, keeping that close's own date.
/**
 * Reduces daily points to the last point of each week (Monday to Sunday, UTC) or month.
 * @param {[string, number][]} points Ascending [day "YYYY-MM-DD", close] points.
 * @param {string} unit "month" for months; any other value (for example "week") gives weeks.
 * @returns {[string, number][]} One point per week or month: the last one in it, with its own date.
 */
export function resample(points, unit) {
  const out = [];
  let key = null;
  for (const p of points) {
    let k;
    if (unit === "month") k = p[0].slice(0, 7);
    else { const t = ms(p[0]); const dow = new Date(t).getUTCDay(); k = dayOf(t - ((dow + 6) % 7) * 86400e3); }
    if (k === key) out[out.length - 1] = p; else { out.push(p); key = k; }
  }
  return out;
}

/**
 * The periods of the simple and exponential averages listed by technicals().
 * @type {number[]}
 */
export const MA_SET = [5, 10, 20, 30, 50, 100, 200];
/**
 * The period of the Hull average listed by technicals().
 * @type {number}
 */
export const HULL = 9;

// The oscillators and moving averages for one time frame (daily, weekly or monthly points).
// Each row: { key, name, value, reading, need } where need > 0 is how many more periods are needed.
/**
 * Summary of the close-only indicators at the latest point: RSI (14), Stochastic RSI (3, 3, 14, 14), MACD (12, 26, 9), Momentum (10), simple and exponential averages for MA_SET, and a Hull average (HULL).
 * @param {[string, number][]} points Ascending [day, close] points for one time frame (daily, weekly or monthly).
 * @returns {{n: number, osc: object[], ma: object[], above: number, below: number, total: number}} osc rows are { key, name, value, reading, need } (the MACD row also has signal); ma rows are { key, name, value, diff, need }, diff being the latest close against the average in %. value is null and need > 0 when more points are needed. above / below / total count the averages the latest close is above or below, out of those that could be worked out.
 */
export function technicals(points) {
  const v = points.map((p) => p[1]);
  const n = v.length, price = last(v);
  const r = rsi(v, 14), sr = stochRsi(v), mc = macd(v), mo = momentum(v, 10);
  const zone = (x, hi, lo) => (x === null ? "" : x >= hi ? `Above ${hi}` : x <= lo ? `Below ${lo}` : `Between ${lo} and ${hi}`);
  const rv = last(r), kv = last(sr.k), mv = last(mc.macd), sv = last(mc.signal), mov = last(mo);
  const osc = [
    { key: "rsi", name: "Relative Strength Index (14)", value: rv, reading: zone(rv, 70, 30), need: 15 - n },
    { key: "stochrsi", name: "Stochastic RSI Fast (3, 3, 14, 14)", value: kv, reading: zone(kv, 80, 20), need: 30 - n },
    { key: "macd", name: "MACD Level (12, 26)", value: mv, reading: mv === null || sv === null ? "" : mv > sv ? "Above its signal line" : mv < sv ? "Below its signal line" : "On its signal line", need: 26 - n, signal: sv },
    { key: "mom", name: "Momentum (10)", value: mov, reading: mov === null ? "" : mov > 0 ? "Positive" : mov < 0 ? "Negative" : "Zero", need: 11 - n },
  ];
  const row = (key, name, series, need) => {
    const a = last(series);
    return { key, name, value: a, diff: a && price ? (price / a - 1) * 100 : null, need };
  };
  const ma = [
    ...MA_SET.map((p) => row(`sma${p}`, `Simple moving average (${p})`, sma(v, p), p - n)),
    ...MA_SET.map((p) => row(`ema${p}`, `Exponential moving average (${p})`, ema(v, p), p - n)),
    row(`hma${HULL}`, `Hull moving average (${HULL})`, hma(v, HULL), HULL + Math.floor(Math.sqrt(HULL)) - 1 - n),
  ];
  const known = ma.filter((x) => x.value !== null);
  return { n, osc, ma, above: known.filter((x) => price > x.value).length, below: known.filter((x) => price < x.value).length, total: known.length };
}

// Change in % from an earlier close to the latest. Calendar periods look for the last close on or before the
// same date that many months or years earlier; they're shown only when the records reach back that far
// (a close no more than 10 days before that date).
/**
 * Change in % from earlier closes to the latest one, over fixed periods.
 * @param {[string, number][]} points Ascending [day "YYYY-MM-DD", close] points.
 * @returns {{key: string, label: string, pct: (number|null), from: (string|null)}[]} Ten rows (1d, 5d, 1m, 3m, 6m, ytd, 1y, 5y, 10y, all), or [] for no points. pct and from are null when the points do not reach back that far.
 */
export function performance(points) {
  const n = points.length;
  if (!n) return [];
  const [ld, lv] = points[n - 1];
  const pct = (from) => (from && from[1] > 0 ? (lv / from[1] - 1) * 100 : null);
  const onOrBefore = (day) => {
    let lo = 0, hi = n - 1, best = -1;
    while (lo <= hi) { const m = (lo + hi) >> 1; if (points[m][0] <= day) { best = m; lo = m + 1; } else hi = m - 1; }
    if (best < 0) return null;
    return ms(day) - ms(points[best][0]) <= 10 * 86400e3 ? points[best] : null;
  };
  const back = (months) => {
    const d = new Date(ms(ld));
    const y = d.getUTCFullYear(), m = d.getUTCMonth() - months, day = d.getUTCDate();
    const t = new Date(Date.UTC(y, m, 1));
    const dim = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
    return dayOf(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), Math.min(day, dim)));
  };
  const yearEnd = `${Number(ld.slice(0, 4)) - 1}-12-31`;
  const rows = [
    ["1d", "1 day", n >= 2 ? points[n - 2] : null],
    ["5d", "5 days", n >= 6 ? points[n - 6] : null],
    ["1m", "1 month", onOrBefore(back(1))],
    ["3m", "3 months", onOrBefore(back(3))],
    ["6m", "6 months", onOrBefore(back(6))],
    ["ytd", "Year to date", onOrBefore(yearEnd)],
    ["1y", "1 year", onOrBefore(back(12))],
    ["5y", "5 years", onOrBefore(back(60))],
    ["10y", "10 years", onOrBefore(back(120))],
    ["all", "Since records start", n >= 2 ? points[0] : null],
  ];
  return rows.map(([key, label, from]) => ({ key, label, pct: pct(from), from: from ? from[0] : null }));
}

// The headline figures: previous close, the 52-week range (or since records start, if shorter), the highest and
// lowest closes kept, the average daily move and the days up and down over the last 30 changes.
/**
 * Headline figures for a series: latest and previous close, 52-week range, highest and lowest close, average daily move.
 * @param {[string, number][]} points Ascending [day "YYYY-MM-DD", close] points.
 * @returns {object|null} { last, day, prev, prevDay, change, changePct, range: { lo, hi, full }, high: { v, day }, low: { v, day }, avgMove, moves, up, down, start, count }, or null for no points. range.full is false when the points cover less than about a year.
 */
export function keyFigures(points) {
  const n = points.length;
  if (!n) return null;
  const [ld, lv] = points[n - 1];
  const prev = n >= 2 ? points[n - 2] : null;
  const since = dayOf(ms(ld) - 364 * 86400e3);
  const yr = points.filter((p) => p[0] > since);
  const lo52 = yr.reduce((a, p) => (p[1] < a[1] ? p : a), yr[0]), hi52 = yr.reduce((a, p) => (p[1] > a[1] ? p : a), yr[0]);
  const lo = points.reduce((a, p) => (p[1] < a[1] ? p : a), points[0]), hi = points.reduce((a, p) => (p[1] > a[1] ? p : a), points[0]);
  const ch = [];
  for (let i = Math.max(1, n - 30); i < n; i++) if (points[i - 1][1] > 0) ch.push((points[i][1] / points[i - 1][1] - 1) * 100);
  return {
    last: lv, day: ld, prev: prev ? prev[1] : null, prevDay: prev ? prev[0] : null,
    change: prev ? lv - prev[1] : null, changePct: prev && prev[1] > 0 ? (lv / prev[1] - 1) * 100 : null,
    range: { lo: lo52[1], hi: hi52[1], full: points[0][0] <= dayOf(ms(ld) - 358 * 86400e3) },
    high: { v: hi[1], day: hi[0] }, low: { v: lo[1], day: lo[0] },
    avgMove: ch.length ? ch.reduce((a, x) => a + Math.abs(x), 0) / ch.length : null,
    moves: ch.length, up: ch.filter((x) => x > 0).length, down: ch.filter((x) => x < 0).length,
    start: points[0][0], count: n,
  };
}

// Month-by-month changes: each month's last close against the month before's, by year (newest first), with the
// year's change (December's close against the year before's, or year to date) and, when two or more years have
// a month, the average for that calendar month.
/**
 * Month-by-month changes in %, by year, from the last close of each month.
 * @param {[string, number][]} points Ascending [day "YYYY-MM-DD", close] points.
 * @returns {{rows: {year: number, months: (number|null)[], total: (number|null)}[], avg: ((number|null)[]|null), filled: number, current: (string|null)}} rows are newest year first, months has 12 entries (January first); avg is the average per calendar month where two or more years have it; filled counts the months with a figure; current is the latest month "YYYY-MM".
 */
export function monthlyReturns(points) {
  const me = resample(points, "month");
  const years = new Map();
  const ym = (d) => [Number(d.slice(0, 4)), Number(d.slice(5, 7))];
  const byKey = new Map(me.map((p) => [p[0].slice(0, 7), p[1]]));
  const prevKey = (y, m) => (m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`);
  for (const [d, c] of me) {
    const [y, m] = ym(d);
    if (!years.has(y)) years.set(y, { year: y, months: new Array(12).fill(null), total: null });
    const before = byKey.get(prevKey(y, m));
    if (before > 0) years.get(y).months[m - 1] = (c / before - 1) * 100;
  }
  for (const [y, row] of years) {
    const end = [...me].reverse().find((p) => Number(p[0].slice(0, 4)) === y);
    const startC = byKey.get(`${y - 1}-12`);
    if (end && startC > 0) row.total = (end[1] / startC - 1) * 100;
  }
  const rows = [...years.values()].sort((a, b) => b.year - a.year);
  const avg = new Array(12).fill(null).map((_, i) => {
    const xs = rows.map((r) => r.months[i]).filter((x) => x !== null);
    return xs.length >= 2 ? xs.reduce((a, x) => a + x, 0) / xs.length : null;
  });
  const filled = rows.reduce((a, r) => a + r.months.filter((x) => x !== null).length, 0);
  return { rows, avg: avg.some((x) => x !== null) ? avg : null, filled, current: me.length ? me[me.length - 1][0].slice(0, 7) : null };
}

/* ---------- Indicators that need each period's high and low ---------- */
// bars: ascending [{ d, o, h, l, c, v }] with h and l known (o and v may be null).

const minOf = (a, i, n) => { let m = Infinity; for (let j = i - n + 1; j <= i; j++) m = Math.min(m, a[j]); return m; };
const maxOf = (a, i, n) => { let m = -Infinity; for (let j = i - n + 1; j <= i; j++) m = Math.max(m, a[j]); return m; };

// Stochastic %K (14, 3, 3): where the close sits in the 14-period high-low range, 0 to 100, averaged over 3
// (that's %K); %D averages %K over 3 more.
/**
 * Stochastic oscillator (slow): raw %K over n periods, smoothed over k (%K), smoothed again over d (%D).
 * @param {number[]} h Highs, oldest first.
 * @param {number[]} l Lows.
 * @param {number[]} c Closes.
 * @param {number} [n=14] Look-back period.
 * @param {number} [k=3] %K smoothing (1 gives the raw, fast %K).
 * @param {number} [d=3] %D smoothing.
 * @returns {{k: (number|null)[], d: (number|null)[]}} 0 to 100, each the same length as c; null where the high-low range is zero or there are too few bars.
 */
export function stochastic(h, l, c, n = 14, k = 3, d = 3) {
  const raw = c.map((_, i) => { if (i < n - 1) return null; const lo = minOf(l, i, n), hi = maxOf(h, i, n); return hi > lo ? ((c[i] - lo) / (hi - lo)) * 100 : null; });
  const K = smaN(raw, k);
  return { k: K, d: smaN(K, d) };
}

// Commodity Channel Index (20): how far the typical price (high + low + close) ÷ 3 is from its 20-period
// average, in units of 0.015 × its mean deviation.
/**
 * Commodity Channel Index.
 * @param {number[]} h Highs, oldest first.
 * @param {number[]} l Lows.
 * @param {number[]} c Closes.
 * @param {number} [n=20] Period.
 * @returns {(number|null)[]} Same length as c; null for the first n - 1 positions; 0 when the mean deviation is zero.
 */
export function cci(h, l, c, n = 20) {
  const tp = c.map((_, i) => (h[i] + l[i] + c[i]) / 3);
  return tp.map((_, i) => {
    if (i < n - 1) return null;
    let m = 0; for (let j = i - n + 1; j <= i; j++) m += tp[j]; m /= n;
    let md = 0; for (let j = i - n + 1; j <= i; j++) md += Math.abs(tp[j] - m); md /= n;
    return md > 0 ? (tp[i] - m) / (0.015 * md) : 0;
  });
}

// Average Directional Index (14), Wilder's: the strength of the trend, up or down (0 to 100), with +DI and −DI.
/**
 * Average Directional Index with +DI and -DI, Wilder's smoothing.
 * @param {number[]} h Highs, oldest first.
 * @param {number[]} l Lows.
 * @param {number[]} c Closes.
 * @param {number} [n=14] Period.
 * @returns {{adx: (number|null)[], pdi: (number|null)[], mdi: (number|null)[]}} Each the same length as c. All null when there are fewer than 2 x n bars; otherwise pdi and mdi start at index n and adx at index 2 x n - 1.
 */
export function adx(h, l, c, n = 14) {
  const len = c.length, out = { adx: new Array(len).fill(null), pdi: new Array(len).fill(null), mdi: new Array(len).fill(null) };
  if (len < 2 * n) return out;
  let tr = 0, pdm = 0, mdm = 0;
  const dx = new Array(len).fill(null);
  for (let i = 1; i < len; i++) {
    const t = Math.max(h[i] - l[i], Math.abs(h[i] - c[i - 1]), Math.abs(l[i] - c[i - 1]));
    const up = h[i] - h[i - 1], dn = l[i - 1] - l[i];
    const p = up > dn && up > 0 ? up : 0, m = dn > up && dn > 0 ? dn : 0;
    if (i <= n) { tr += t; pdm += p; mdm += m; if (i < n) continue; }
    else { tr = tr - tr / n + t; pdm = pdm - pdm / n + p; mdm = mdm - mdm / n + m; }
    const pi = tr > 0 ? (100 * pdm) / tr : 0, mi = tr > 0 ? (100 * mdm) / tr : 0;
    out.pdi[i] = pi; out.mdi[i] = mi;
    dx[i] = pi + mi > 0 ? (100 * Math.abs(pi - mi)) / (pi + mi) : 0;
  }
  let a = 0;
  for (let i = n; i < 2 * n; i++) a += dx[i];
  a /= n; out.adx[2 * n - 1] = a;
  for (let i = 2 * n; i < len; i++) { a = (a * (n - 1) + dx[i]) / n; out.adx[i] = a; }
  return out;
}

// Williams %R (14): where the close sits below the 14-period high, 0 to −100.
/**
 * Williams %R.
 * @param {number[]} h Highs, oldest first.
 * @param {number[]} l Lows.
 * @param {number[]} c Closes.
 * @param {number} [n=14] Period.
 * @returns {(number|null)[]} 0 to -100, same length as c; null for the first n - 1 positions and where the high-low range is zero.
 */
export function williamsR(h, l, c, n = 14) {
  return c.map((_, i) => { if (i < n - 1) return null; const lo = minOf(l, i, n), hi = maxOf(h, i, n); return hi > lo ? ((hi - c[i]) / (hi - lo)) * -100 : null; });
}

// Ultimate Oscillator (7, 14, 28): buying pressure over the true range, on three time spans weighted 4, 2 and 1.
/**
 * Ultimate Oscillator.
 * @param {number[]} h Highs, oldest first.
 * @param {number[]} l Lows.
 * @param {number[]} c Closes.
 * @param {number} [a=7] Short span.
 * @param {number} [b=14] Middle span.
 * @param {number} [d=28] Long span.
 * @returns {(number|null)[]} 0 to 100, same length as c; null for the first d positions.
 */
export function ultimate(h, l, c, a = 7, b = 14, d = 28) {
  const bp = c.map((_, i) => (i ? c[i] - Math.min(l[i], c[i - 1]) : null));
  const tr = c.map((_, i) => (i ? Math.max(h[i], c[i - 1]) - Math.min(l[i], c[i - 1]) : null));
  const avg = (i, n) => { let s = 0, t = 0; for (let j = i - n + 1; j <= i; j++) { s += bp[j]; t += tr[j]; } return t > 0 ? s / t : 0; };
  return c.map((_, i) => (i < d ? null : (100 * (4 * avg(i, a) + 2 * avg(i, b) + avg(i, d))) / 7));
}

// Awesome Oscillator: the 5-period average of the midpoint (high + low) ÷ 2 minus its 34-period average.
/**
 * Awesome Oscillator (5, 34).
 * @param {number[]} h Highs, oldest first.
 * @param {number[]} l Lows.
 * @returns {(number|null)[]} Same length as h; null for the first 33 positions.
 */
export function awesome(h, l) {
  const mid = h.map((_, i) => (h[i] + l[i]) / 2);
  const f = sma(mid, 5), s = sma(mid, 34);
  return mid.map((_, i) => (f[i] !== null && s[i] !== null ? f[i] - s[i] : null));
}

// Bull Bear Power (13): (high − 13-period EMA of the close) + (low − that EMA).
/**
 * Bull Bear Power: bull power (high - EMA) plus bear power (low - EMA).
 * @param {number[]} h Highs, oldest first.
 * @param {number[]} l Lows.
 * @param {number[]} c Closes.
 * @param {number} [n=13] EMA period.
 * @returns {(number|null)[]} Same length as c; null for the first n - 1 positions.
 */
export function bullBear(h, l, c, n = 13) {
  const e = ema(c, n);
  return c.map((_, i) => (e[i] === null ? null : h[i] - e[i] + (l[i] - e[i])));
}

// Ichimoku base line (Kijun-sen, 26): the midpoint of the 26-period high and low.
/**
 * Ichimoku base line (Kijun-sen).
 * @param {number[]} h Highs, oldest first.
 * @param {number[]} l Lows.
 * @param {number} [n=26] Period.
 * @returns {(number|null)[]} Same length as h; null for the first n - 1 positions.
 */
export function ichimokuBase(h, l, n = 26) {
  return h.map((_, i) => (i < n - 1 ? null : (maxOf(h, i, n) + minOf(l, i, n)) / 2));
}

// Volume-weighted moving average (20).
/**
 * Volume-weighted moving average.
 * @param {number[]} c Closes, oldest first.
 * @param {(number|null)[]} v Volumes.
 * @param {number} [n=20] Period.
 * @returns {(number|null)[]} Same length as c; null for the first n - 1 positions and wherever any of the last n volumes is missing or not above zero.
 */
export function vwma(c, v, n = 20) {
  return c.map((_, i) => {
    if (i < n - 1) return null;
    let s = 0, w = 0; for (let j = i - n + 1; j <= i; j++) { if (!(v[j] > 0)) return null; s += c[j] * v[j]; w += v[j]; }
    return w > 0 ? s / w : null;
  });
}

// Pivot points for the next period, from one period's open, high, low and close.
/**
 * Pivot points for the next period by five methods.
 * @param {{o: (number|null), h: number, l: number, c: number}} bar One period: open (may be null), high, low, close.
 * @returns {{classic: object, fib: object, cam: object, woodie: object, dm: (object|null)}} classic, fib (Fibonacci), cam (Camarilla) and woodie each have { R3, R2, R1, P, S1, S2, S3 }; dm (DeMark) has { R1, P, S1 } and is null without a finite open.
 */
export function pivots({ o, h, l, c }) {
  const r = h - l, P = (h + l + c) / 3;
  const classic = { R3: h + 2 * (P - l), R2: P + r, R1: 2 * P - l, P, S1: 2 * P - h, S2: P - r, S3: l - 2 * (h - P) };
  const fib = { R3: P + r, R2: P + 0.618 * r, R1: P + 0.382 * r, P, S1: P - 0.382 * r, S2: P - 0.618 * r, S3: P - r };
  const cam = { R3: c + (1.1 * r) / 4, R2: c + (1.1 * r) / 6, R1: c + (1.1 * r) / 12, P, S1: c - (1.1 * r) / 12, S2: c - (1.1 * r) / 6, S3: c - (1.1 * r) / 4 };
  const Pw = (h + l + 2 * c) / 4;
  const woodie = { R3: h + 2 * (Pw - l), R2: Pw + r, R1: 2 * Pw - l, P: Pw, S1: 2 * Pw - h, S2: Pw - r, S3: l - 2 * (h - Pw) };
  let dm = null;
  if (o !== null && o !== undefined && Number.isFinite(o)) {
    const X = c < o ? h + 2 * l + c : c > o ? 2 * h + l + c : h + l + 2 * c;
    dm = { R1: X / 2 - l, P: X / 4, S1: X / 2 - h };
  }
  return { classic, fib, cam, woodie, dm };
}

// The bars of each week or month: first open, highest high, lowest low, last close, total volume.
/**
 * Combines daily bars into weekly (Monday to Sunday, UTC) or monthly bars.
 * @param {{d: string, o: (number|null), h: number, l: number, c: number, v: (number|null)}[]} bars Ascending daily bars, d = "YYYY-MM-DD".
 * @param {string} unit "month" for months; any other value (for example "week") gives weeks.
 * @returns {object[]} One new bar per week or month: first open, highest high, lowest low, last close and its date, summed volume (null if any day has none), plus key (the Monday, or the month "YYYY-MM").
 */
export function resampleBars(bars, unit) {
  const out = []; let key = null;
  for (const b of bars) {
    let k;
    if (unit === "month") k = b.d.slice(0, 7);
    else { const t = ms(b.d); const dow = new Date(t).getUTCDay(); k = dayOf(t - ((dow + 6) % 7) * 86400e3); }
    if (k !== key) { out.push({ ...b, key: k }); key = k; continue; }
    const a = out[out.length - 1];
    a.h = Math.max(a.h, b.h); a.l = Math.min(a.l, b.l); a.c = b.c; a.d = b.d;
    a.v = a.v > 0 && b.v > 0 ? a.v + b.v : null;
  }
  return out;
}

// The high-low indicators for one time frame. need > 0: how many more periods with highs and lows are needed.
/**
 * Summary of the high-low indicators at the latest bar: Stochastic %K (14, 3, 3), CCI (20), ADX (14), Williams %R (14), Ultimate Oscillator (7, 14, 28), Awesome Oscillator, Bull Bear Power (13), the Ichimoku base line (26) and, when the last 20 bars all have a volume, VWMA (20).
 * @param {{d?: string, o?: (number|null), h: number, l: number, c: number, v?: (number|null)}[]} bars Ascending bars for one time frame.
 * @returns {{n: number, osc: object[], lines: object[]}} osc rows are { key, name, value, reading, need } (the ADX row also has pdi and mdi; the last two have price: true, meaning the value is in price units); lines rows are { key, name, value, diff, need }. value is null and need > 0 when more bars are needed.
 */
export function hlTechnicals(bars) {
  const n = bars.length;
  const h = bars.map((b) => b.h), l = bars.map((b) => b.l), c = bars.map((b) => b.c), v = bars.map((b) => b.v);
  const L = (a) => (a.length ? a[a.length - 1] : null);
  const st = stochastic(h, l, c), dx = adx(h, l, c);
  const zone = (x, hi, lo, fmt = String) => (x === null ? "" : x >= hi ? `Above ${fmt(hi)}` : x <= lo ? `Below ${fmt(lo)}` : `Between ${fmt(lo)} and ${fmt(hi)}`);
  const neg = (x) => (x < 0 ? "−" + Math.abs(x) : String(x));
  const sign = (x) => (x === null ? "" : x > 0 ? "Positive" : x < 0 ? "Negative" : "Zero");
  const kv = L(st.k), cv = L(cci(h, l, c)), av = L(dx.adx), wv = L(williamsR(h, l, c)), uv = L(ultimate(h, l, c)), aov = L(awesome(h, l)), bv = L(bullBear(h, l, c));
  const osc = [
    { key: "stoch", name: "Stochastic %K (14, 3, 3)", value: kv, reading: zone(kv, 80, 20), need: 16 - n },
    { key: "cci", name: "Commodity Channel Index (20)", value: cv, reading: zone(cv, 100, -100, neg), need: 20 - n },
    { key: "adx", name: "Average Directional Index (14)", value: av, reading: zone(av, 25, 20), need: 28 - n, pdi: L(dx.pdi), mdi: L(dx.mdi) },
    { key: "willr", name: "Williams Percent Range (14)", value: wv, reading: zone(wv, -20, -80, neg), need: 14 - n },
    { key: "uo", name: "Ultimate Oscillator (7, 14, 28)", value: uv, reading: zone(uv, 70, 30), need: 29 - n },
    { key: "ao", name: "Awesome Oscillator", value: aov, reading: sign(aov), need: 34 - n, price: true },
    { key: "bbp", name: "Bull Bear Power", value: bv, reading: sign(bv), need: 13 - n, price: true },
  ];
  const price = L(c);
  const line = (key, name, val, need) => ({ key, name, value: val, diff: val && price ? (price / val - 1) * 100 : null, need });
  const hasVol = v.slice(-20).length === 20 && v.slice(-20).every((x) => x > 0);
  const lines = [line("kijun", "Ichimoku base line (9, 26, 52, 26)", L(ichimokuBase(h, l)), 26 - n)];
  if (hasVol) lines.push(line("vwma", "Volume-weighted moving average (20)", L(vwma(c, v)), 20 - n));
  return { n, osc, lines };
}
