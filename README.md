# market-technicals

Technical indicators for price series, in plain JavaScript with no dependencies.

One ES module, pure functions. It works out moving averages (simple, exponential, weighted, Hull,
volume-weighted), RSI, Stochastic RSI, MACD, momentum, the stochastic oscillator, CCI, ADX, Williams %R, the
Ultimate and Awesome oscillators, Bull Bear Power, the Ichimoku base line and pivot points (classic, Fibonacci,
Camarilla, Woodie, DeMark). It also turns daily data into weekly or monthly data and works out performance over
set periods, key figures and month-by-month returns.

The code is extracted from the Markets section of [azharsarwar.com](https://azharsarwar.com).

## Install

```sh
npm install market-technicals
```

Node 18 or later. The package is an ES module (`import`, not `require`). It has no dependencies, so
`src/index.js` can also be copied into a project or loaded in a browser as it is.

## Usage

```js
import { sma, ema, rsi, macd, resample, pivots, technicals } from 'market-technicals';

const closes = [44.34, 44.09, 44.15, 43.61, 44.33, 44.83, 45.10, 45.42, 45.84, 46.08, 45.89, 46.03, 45.61, 46.28, 46.28, 46.00];
console.log(sma(closes, 5).at(-1));    // 46.04 to two decimals (average of the last 5 closes)
console.log(ema(closes, 5).at(-1));    // 46.0175...
console.log(rsi(closes, 14).at(-1));   // 66.2496...
console.log(macd(closes).macd.at(-1)); // null: MACD (12, 26) needs 26 closes

const points = [['2024-12-30', 101], ['2024-12-31', 103], ['2025-01-02', 102], ['2025-01-06', 105]];
console.log(resample(points, 'week'));  // [['2025-01-02', 102], ['2025-01-06', 105]]
console.log(resample(points, 'month')); // [['2024-12-31', 103], ['2025-01-06', 105]]

console.log(pivots({ o: 100, h: 110, l: 95, c: 105 }).classic.P); // 103.33...
console.log(technicals(points).osc[0]); // { key: 'rsi', name: 'Relative Strength Index (14)', value: null, reading: '', need: 11 }
```

## Inputs

Three shapes of input are used. All are oldest first.

| Shape | What it is |
| --- | --- |
| values | An array of numbers, for example closing prices: `[101, 103, 102]`. |
| points | An array of `[day, close]` pairs, the day as a `"YYYY-MM-DD"` string: `[['2025-01-02', 102], ...]`. |
| bars | An array of `{ d, o, h, l, c, v }` objects: day (`"YYYY-MM-DD"`), open, high, low, close, volume. `o` and `v` may be `null`. |

The indicators that need highs and lows take them as separate arrays of the same length (`h`, `l`, `c`, and
`v` for the volume-weighted average), not as bars. To get them from bars: `bars.map((b) => b.h)` and so on.

Functions that return a series return an array of the same length as the input, with `null` in every position
where there is not yet enough data.

## Functions

### From closing prices

| Function | Input | Output | Meaning |
| --- | --- | --- | --- |
| `sma(values, n)` | values, period | array of number or null | Simple moving average of the last `n` values. |
| `ema(values, n)` | values (leading nulls allowed), period | array of number or null | Exponential moving average, started from the simple average of the first `n` values. |
| `wma(values, n)` | values (leading nulls allowed), period | array of number or null | Weighted moving average: the latest value counts `n` times, the one before `n - 1` times, and so on. |
| `hma(values, n)` | values, period | array of number or null | Hull moving average. |
| `rsi(values, n = 14)` | values, period | array of number or null, 0 to 100 | Relative Strength Index with Wilder's smoothing. |
| `stochRsi(values, { rsiN = 14, stochN = 14, k = 3, d = 3 })` | values, options | `{ k, d }`, each an array, 0 to 100 | Stochastic RSI: where the RSI sits in its own recent range, averaged over `k`, then over `d`. |
| `macd(values, fast = 12, slow = 26, sig = 9)` | values, three periods | `{ macd, signal }`, each an array | MACD line (fast EMA minus slow EMA) and its signal line (EMA of the MACD line). |
| `momentum(values, n = 10)` | values, period | array of number or null | Each value minus the value `n` positions earlier. |

### From highs, lows and closes

| Function | Input | Output | Meaning |
| --- | --- | --- | --- |
| `stochastic(h, l, c, n = 14, k = 3, d = 3)` | highs, lows, closes, three periods | `{ k, d }`, each an array, 0 to 100 | Stochastic oscillator: where the close sits in the `n`-period high-low range, averaged over `k` (%K), then over `d` (%D). |
| `cci(h, l, c, n = 20)` | highs, lows, closes, period | array of number or null | Commodity Channel Index. |
| `adx(h, l, c, n = 14)` | highs, lows, closes, period | `{ adx, pdi, mdi }`, each an array, 0 to 100 | Average Directional Index with +DI and -DI, Wilder's smoothing. |
| `williamsR(h, l, c, n = 14)` | highs, lows, closes, period | array of number or null, 0 to -100 | Williams %R. |
| `ultimate(h, l, c, a = 7, b = 14, d = 28)` | highs, lows, closes, three spans | array of number or null, 0 to 100 | Ultimate Oscillator, the three spans weighted 4, 2 and 1. |
| `awesome(h, l)` | highs, lows | array of number or null | Awesome Oscillator: 5-period average of the midpoint minus its 34-period average. |
| `bullBear(h, l, c, n = 13)` | highs, lows, closes, period | array of number or null | Bull Bear Power: (high - EMA of the close) + (low - EMA of the close). |
| `ichimokuBase(h, l, n = 26)` | highs, lows, period | array of number or null | Ichimoku base line (Kijun-sen): midpoint of the `n`-period high and low. |
| `vwma(c, v, n = 20)` | closes, volumes, period | array of number or null | Volume-weighted moving average. |
| `pivots({ o, h, l, c })` | one bar (open may be null) | `{ classic, fib, cam, woodie, dm }` | Pivot points for the next period. Each of the first four has `R3, R2, R1, P, S1, S2, S3`; `dm` (DeMark) has `R1, P, S1`, or is `null` without an open. |

### Dates and summaries

| Function | Input | Output | Meaning |
| --- | --- | --- | --- |
| `resample(points, unit)` | points, `"week"` or `"month"` | points | The last point of each week or month, with its own date. |
| `resampleBars(bars, unit)` | bars, `"week"` or `"month"` | bars, each with an added `key` | Weekly or monthly bars: first open, highest high, lowest low, last close, total volume. |
| `performance(points)` | points | array of `{ key, label, pct, from }` | Change in % to the latest close over 1 day, 5 days, 1, 3 and 6 months, year to date, 1, 5 and 10 years, and since the first point. |
| `keyFigures(points)` | points | object, or `null` for no points | Latest and previous close, change, 52-week range, highest and lowest close, average daily move and days up and down over the last 30 changes. |
| `monthlyReturns(points)` | points | `{ rows, avg, filled, current }` | Each month's change in %, by year (newest first), each year's change, and the average for each calendar month. |
| `technicals(points)` | points | `{ n, osc, ma, above, below, total }` | The latest RSI, Stochastic RSI, MACD and momentum, and the simple and exponential averages for 5 to 200 periods plus a Hull average, each with how many more points it needs. |
| `hlTechnicals(bars)` | bars | `{ n, osc, lines }` | The latest value of the seven high-low oscillators, the Ichimoku base line and (with volume) the volume-weighted average, each with how many more bars it needs. |
| `MA_SET` | | `[5, 10, 20, 30, 50, 100, 200]` | The periods `technicals()` uses for the simple and exponential averages. |
| `HULL` | | `9` | The period `technicals()` uses for the Hull average. |

The rows returned by `technicals()` and `hlTechnicals()` carry an English `name` (such as "Relative Strength
Index (14)") and a `reading` that states a fact (such as "Above 70" or "Below its signal line"). There are no
buy or sell signals. Use the `key` of a row if you want to show your own wording.

## Conventions

Different sources define some indicators slightly differently. This is what this package does.

- **Order.** Every input is oldest first. Dates are `"YYYY-MM-DD"` strings and are read as UTC.
- **EMA.** The first value is the simple average of the first `n` values; after that each new value counts
  `2 / (n + 1)`. The MACD signal line is started the same way.
- **RSI.** Wilder's smoothing. The first average gain and loss are simple averages of the first `n` changes;
  after that, `average = (previous average x (n - 1) + latest) / n`. The first value is at position `n`
  (counting from 0). The RSI is 100 when there were no falls and 50 when nothing moved at all.
- **ADX.** Wilder's smoothing. True range and directional movement are first summed over `n` periods, then
  carried forward as `sum - sum / n + latest`. The first ADX is the simple average of the first `n` DX values, so
  the ADX needs `2 x n` bars. With fewer bars than that, `adx`, `pdi` and `mdi` are all null.
- **Stochastic.** `stochastic()` returns the slow version by default: %K is the raw figure averaged over 3
  periods. Pass `k = 1` for the raw (fast) %K. Where the high-low range is zero the value is `null`, and an
  average is given only when every value in its window exists.
- **Stochastic RSI.** Worked out from the unrounded RSI. `null` where the RSI's range is zero.
- **CCI.** Uses the mean deviation and the constant 0.015. 0 when the mean deviation is zero.
- **Hull.** `WMA(2 x WMA(floor(n / 2)) - WMA(n))` over `floor(sqrt(n))` values.
- **Weeks and months.** A week runs from Monday to Sunday. `resample()` and `resampleBars()` group by month
  when `unit` is `"month"` and by week for any other value. A weekly or monthly bar keeps the date of its last
  day; its `key` is the Monday of the week, or the month as `"YYYY-MM"`. A weekly or monthly volume is `null`
  if any day in it has no volume.
- **Performance.** "1 day" and "5 days" count points, not calendar days. The calendar periods use the last
  close on or before the same date that many months earlier (moved to the month end when that month is
  shorter), and only if that close is no more than 10 days before the date; otherwise `pct` is `null`.
  "Year to date" starts from the last close of the year before.
- **Key figures.** The 52-week range covers the last 364 days up to the latest point.
- **Pivot points.** Classic: `P = (H + L + C) / 3`. Fibonacci: P plus or minus 0.382, 0.618 and 1 x the range.
  Camarilla: the close plus or minus `1.1 x range / 12`, `/ 6` and `/ 4`, with the classic P. Woodie:
  `P = (H + L + 2C) / 4`. DeMark needs the open.
- **No input checks.** The functions do not validate what they are given. A `NaN` or `Infinity` inside a
  series carries through to later results (leading nulls or non-finite values are skipped by `ema()` and
  `wma()` only). `sma()` counts a `null` as 0. Pass finite numbers.

## Not investment advice

This package does arithmetic on the numbers you give it. Nothing it returns is investment advice or a
recommendation to buy or sell anything. Check any figure you depend on against another source.

## Tests

```sh
npm test
```

This runs the tests in `test/` with Node's built-in test runner; nothing needs to be installed. The tests check
each function against small examples worked by hand (the working is in the comments) and cover inputs that
are empty, too short or not finite.

One file, `test/reference.test.js`, compares `sma`, `ema`, `wma`, `rsi`, `macd`, `stochRsi`, `stochastic`,
`cci`, `adx`, `williamsR`, `awesome` and `ichimokuBase` with the
[technicalindicators](https://www.npmjs.com/package/technicalindicators) package on a fixed made-up series of
320 bars. Those checks are skipped unless that package is installed:

```sh
npm install --no-save technicalindicators
npm test
```

The other functions have no cross-check of this kind; they are covered by the hand-worked tests only.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). To report a security problem, see [SECURITY.md](SECURITY.md).

## Licence

[MIT](LICENSE). Copyright (c) 2026 Azhar Sarwar.
