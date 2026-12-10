import test from 'node:test';
import assert from 'node:assert/strict';
import { resample, resampleBars, performance, keyFigures, monthlyReturns } from '../src/index.js';

const near = (a, b, e = 1e-9) => assert.ok(a !== null && Math.abs(a - b) <= e, `${a} is not within ${e} of ${b}`);

// 2024-12-30 is a Monday, so the week of 30 December 2024 to 5 January 2025 crosses the year boundary.
const pts = [
  ['2024-12-27', 1], // Friday
  ['2024-12-30', 2], // Monday
  ['2024-12-31', 3], // Tuesday
  ['2025-01-02', 4], // Thursday
  ['2025-01-03', 5], // Friday
  ['2025-01-05', 6], // Sunday: still the week that began on 30 December
  ['2025-01-06', 7], // Monday: a new week
  ['2025-01-31', 8], // Friday
  ['2025-02-03', 9], // Monday
];

test('resample to weeks: Monday to Sunday, last point of each week, across a year boundary', () => {
  assert.deepEqual(resample(pts, 'week'), [['2024-12-27', 1], ['2025-01-05', 6], ['2025-01-06', 7], ['2025-01-31', 8], ['2025-02-03', 9]]);
});

test('resample to months: last point of each month, across a year boundary', () => {
  assert.deepEqual(resample(pts, 'month'), [['2024-12-31', 3], ['2025-01-31', 8], ['2025-02-03', 9]]);
});

test('resample: any unit other than "month" gives weeks; no points gives []', () => {
  assert.deepEqual(resample(pts), resample(pts, 'week'));
  assert.deepEqual(resample([], 'week'), []);
  assert.deepEqual(resample([], 'month'), []);
});

const bars = [
  { d: '2024-12-27', o: 10, h: 12, l: 9, c: 11, v: 100 },
  { d: '2024-12-30', o: 11, h: 13, l: 10, c: 12, v: 200 },
  { d: '2024-12-31', o: 12, h: 15, l: 11, c: 14, v: 300 },
  { d: '2025-01-02', o: 14, h: 14.5, l: 8, c: 9, v: 400 },
  { d: '2025-01-06', o: 9, h: 10, l: 7, c: 8, v: null },
  { d: '2025-01-07', o: 8, h: 9, l: 6, c: 7, v: 500 },
];

test('resampleBars to weeks: first open, highest high, lowest low, last close, summed volume', () => {
  const copy = structuredClone(bars);
  assert.deepEqual(resampleBars(bars, 'week'), [
    { d: '2024-12-27', o: 10, h: 12, l: 9, c: 11, v: 100, key: '2024-12-23' },
    { d: '2025-01-02', o: 11, h: 15, l: 8, c: 9, v: 900, key: '2024-12-30' },
    { d: '2025-01-07', o: 9, h: 10, l: 6, c: 7, v: null, key: '2025-01-06' }, // one day has no volume
  ]);
  assert.deepEqual(bars, copy, 'the input is left as it was');
});

test('resampleBars to months, across a year boundary', () => {
  assert.deepEqual(resampleBars(bars, 'month'), [
    { d: '2024-12-31', o: 10, h: 15, l: 9, c: 14, v: 600, key: '2024-12' },
    { d: '2025-01-07', o: 14, h: 14.5, l: 6, c: 7, v: null, key: '2025-01' },
  ]);
  assert.deepEqual(resampleBars([], 'month'), []);
});

test('performance: each period finds the right earlier close', () => {
  const p = [
    ['2024-01-31', 100], ['2024-12-31', 200], ['2025-01-15', 210], ['2025-02-10', 220], ['2025-03-07', 230],
    ['2025-03-10', 240], ['2025-03-11', 250], ['2025-03-12', 260], ['2025-03-13', 270], ['2025-03-14', 280], ['2025-03-15', 300],
  ];
  const rows = performance(p);
  assert.deepEqual(rows.map((r) => r.key), ['1d', '5d', '1m', '3m', '6m', 'ytd', '1y', '5y', '10y', 'all']);
  const by = Object.fromEntries(rows.map((r) => [r.key, r]));
  assert.equal(by['1d'].from, '2025-03-14'); near(by['1d'].pct, (300 / 280 - 1) * 100);
  assert.equal(by['5d'].from, '2025-03-10'); near(by['5d'].pct, 25);          // five points back
  assert.equal(by['1m'].from, '2025-02-10'); near(by['1m'].pct, (300 / 220 - 1) * 100); // last close on or before 15 February
  assert.equal(by.ytd.from, '2024-12-31'); near(by.ytd.pct, 50);              // last close of the year before
  assert.equal(by.all.from, '2024-01-31'); near(by.all.pct, 200);
  // nothing within 10 days of 15 December, 15 September or 15 March 2024, and nothing 5 or 10 years back
  for (const k of ['3m', '6m', '1y', '5y', '10y']) assert.deepEqual([by[k].pct, by[k].from], [null, null], k);
  assert.equal(by['1m'].label, '1 month');
});

test('performance: the same date a month back, moved to the month end when the month is shorter', () => {
  const from1m = (points) => performance(points).find((r) => r.key === '1m').from;
  assert.equal(from1m([['2025-02-28', 100], ['2025-03-31', 110]]), '2025-02-28');
  assert.equal(from1m([['2024-02-29', 100], ['2024-03-31', 110]]), '2024-02-29'); // leap year
  assert.equal(from1m([['2024-12-15', 100], ['2025-01-15', 110]]), '2024-12-15'); // back across the year
});

test('performance: an earlier close counts only if it is at most 10 days before the date', () => {
  const from1m = (points) => performance(points).find((r) => r.key === '1m').from;
  assert.equal(from1m([['2025-02-05', 100], ['2025-03-15', 110]]), '2025-02-05'); // 10 days before 15 February
  assert.equal(from1m([['2025-02-04', 100], ['2025-03-15', 110]]), null);         // 11 days
});

test('performance: no points gives []; one point gives ten empty rows', () => {
  assert.deepEqual(performance([]), []);
  const one = performance([['2025-01-01', 5]]);
  assert.equal(one.length, 10);
  assert.ok(one.every((r) => r.pct === null && r.from === null));
});

test('keyFigures: previous close, 52-week range, highest and lowest, average move', () => {
  const k = keyFigures([['2023-01-02', 50], ['2024-06-03', 80], ['2025-03-10', 100], ['2025-03-11', 90], ['2025-03-12', 99]]);
  assert.equal(k.last, 99); assert.equal(k.day, '2025-03-12');
  assert.equal(k.prev, 90); assert.equal(k.prevDay, '2025-03-11');
  assert.equal(k.change, 9); near(k.changePct, 10);
  // the 52 weeks to 12 March 2025 leave out the 2023 close
  assert.deepEqual(k.range, { lo: 80, hi: 100, full: true });
  assert.deepEqual(k.high, { v: 100, day: '2025-03-10' });
  assert.deepEqual(k.low, { v: 50, day: '2023-01-02' });
  // changes: +60%, +25%, -10%, +10% -> average size 26.25%
  near(k.avgMove, 26.25);
  assert.deepEqual([k.moves, k.up, k.down], [4, 3, 1]);
  assert.equal(k.start, '2023-01-02'); assert.equal(k.count, 5);
});

test('keyFigures: no points gives null; one point has no previous close; a short record is marked', () => {
  assert.equal(keyFigures([]), null);
  const k = keyFigures([['2025-01-01', 5]]);
  assert.deepEqual([k.last, k.prev, k.prevDay, k.change, k.changePct, k.avgMove, k.moves], [5, null, null, null, null, null, 0]);
  assert.deepEqual(k.range, { lo: 5, hi: 5, full: false });
});

test('keyFigures: the average move looks at the last 30 changes only', () => {
  const p = Array.from({ length: 50 }, (_, i) => [new Date(Date.UTC(2025, 0, 1 + i)).toISOString().slice(0, 10), 100 + i]);
  const k = keyFigures(p);
  assert.deepEqual([k.moves, k.up, k.down], [30, 30, 0]);
});

test('monthlyReturns: month end against the month end before, by year', () => {
  const m = monthlyReturns([
    ['2023-12-29', 100], ['2024-01-15', 105], ['2024-01-31', 110], ['2024-02-29', 121],
    ['2024-12-31', 132], ['2025-01-31', 145.2], ['2025-02-14', 150],
  ]);
  assert.deepEqual(m.rows.map((r) => r.year), [2025, 2024, 2023]); // newest first
  const [y25, y24, y23] = m.rows;
  // 2024: January 110 / 100, February 121 / 110; December has no November close before it.
  near(y24.months[0], 10); near(y24.months[1], 10);
  assert.deepEqual(y24.months.slice(2), new Array(10).fill(null));
  near(y24.total, 32);                    // 132 against 100, December against December
  // 2025: January 145.2 / 132; February (so far) 150 / 145.2; the year so far 150 / 132.
  near(y25.months[0], 10); near(y25.months[1], (150 / 145.2 - 1) * 100);
  near(y25.total, (150 / 132 - 1) * 100);
  // 2023: nothing to compare with
  assert.deepEqual(y23.months, new Array(12).fill(null));
  assert.equal(y23.total, null);
  // averages only where two or more years have that month
  near(m.avg[0], 10); near(m.avg[1], (10 + (150 / 145.2 - 1) * 100) / 2);
  assert.deepEqual(m.avg.slice(2), new Array(10).fill(null));
  assert.equal(m.filled, 4);
  assert.equal(m.current, '2025-02');
});

test('monthlyReturns: no points; and no averages with a single year', () => {
  assert.deepEqual(monthlyReturns([]), { rows: [], avg: null, filled: 0, current: null });
  const m = monthlyReturns([['2025-01-31', 100], ['2025-02-28', 110]]);
  assert.equal(m.avg, null);
  assert.equal(m.filled, 1);
});
