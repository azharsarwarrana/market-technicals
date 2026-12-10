# Changelog

All notable changes to this package are listed here. Versions follow [semantic versioning](https://semver.org/).

## 0.1.0 - 2026-12-10

First release, extracted from the Markets section of azharsarwar.com.

- Moving averages: `sma`, `ema` (started from a simple average), `wma`, `hma`, `vwma`.
- Oscillators from closing prices: `rsi` (Wilder), `stochRsi`, `macd`, `momentum`.
- Indicators from highs and lows: `stochastic`, `cci`, `adx` (Wilder, with +DI and -DI), `williamsR`,
  `ultimate`, `awesome`, `bullBear`, `ichimokuBase`.
- `pivots`: classic, Fibonacci, Camarilla, Woodie and DeMark pivot points.
- Dates: `resample` and `resampleBars` (weeks from Monday to Sunday, and months).
- Summaries: `technicals`, `hlTechnicals`, `performance`, `keyFigures`, `monthlyReturns`, and the constants
  `MA_SET` and `HULL`.
- Tests with Node's built-in test runner, and an optional comparison with the `technicalindicators` package.
