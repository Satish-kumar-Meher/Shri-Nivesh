import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  calculateAbsoluteReturn,
  calculateCagr,
  calculateCalendarYearReturns,
  calculateHistoricalLumpsum,
  calculateHistoricalSip,
  calculateNavRiskMetrics,
  calculateTrailingReturns,
  calculateXirr,
  findNavOnOrAfter,
  findNavOnOrBefore,
  type NavDataPoint,
} from './mfReturns';

const SAMPLE_SERIES: NavDataPoint[] = [
  { date: '2024-01-02', nav: 100 },
  { date: '2024-02-01', nav: 105 },
  { date: '2024-03-01', nav: 90 },
  { date: '2024-04-01', nav: 100 },
  { date: '2024-05-01', nav: 110 },
  { date: '2024-12-31', nav: 120 },
  { date: '2025-01-02', nav: 121 },
  { date: '2025-06-02', nav: 130 },
  { date: '2025-12-31', nav: 144 },
];

test('binary search NAV snapping handles weekends and holidays', () => {
  assert.deepEqual(findNavOnOrBefore(SAMPLE_SERIES, '2024-01-05'), { date: '2024-01-02', nav: 100 });
  assert.deepEqual(findNavOnOrAfter(SAMPLE_SERIES, '2024-01-03'), { date: '2024-02-01', nav: 105 });
  assert.equal(findNavOnOrBefore(SAMPLE_SERIES, '2023-12-31'), null);
});

test('absolute return and CAGR match exact mathematical formulas', () => {
  assert.equal(calculateAbsoluteReturn(100, 120)?.toFixed(2), '20.00');
  assert.equal(calculateAbsoluteReturn(0, 120), null);
  const cagr = calculateCagr(100, 144, '2024-01-01', '2026-01-01');
  assert.ok(cagr !== null && Math.abs(cagr - 20) < 0.15, `Expected ~20%, got ${cagr}`);
});

test('calculateTrailingReturns returns null when history is insufficient', () => {
  const rows = calculateTrailingReturns(SAMPLE_SERIES);
  const r1y = rows.find((r) => r.period === '1Y');
  const r5y = rows.find((r) => r.period === '5Y');
  assert.ok(r1y && r1y.absoluteReturnPct !== null && Math.abs(r1y.absoluteReturnPct - 20) < 0.01);
  assert.equal(r5y?.absoluteReturnPct, null);
  assert.equal(r5y?.cagrPct, null);
});

test('calculateCalendarYearReturns computes consecutive annual bars cleanly', () => {
  const bars = calculateCalendarYearReturns(SAMPLE_SERIES);
  assert.equal(bars.length, 2);
  assert.equal(bars[0].year, 2024);
  assert.ok(Math.abs(bars[0].returnPct - 20) < 0.01);
  assert.equal(bars[1].year, 2025);
  assert.ok(Math.abs(bars[1].returnPct - 20) < 0.01);
});

test('calculateHistoricalLumpsum uses actual NAV units purchased', () => {
  const res = calculateHistoricalLumpsum(SAMPLE_SERIES, 10000, '2024-01-01');
  assert.ok(res !== null);
  assert.equal(res.purchaseDate, '2024-01-02');
  assert.equal(res.units, 100);
  assert.equal(res.currentValue, 14400);
  assert.equal(res.gain, 4400);
  assert.ok(Math.abs(res.absoluteReturnPct - 44) < 0.01);
});

test('calculateHistoricalSip accumulates units on real historical NAV dates', () => {
  const res = calculateHistoricalSip(SAMPLE_SERIES, 1000, '2024-01-01', '2024-05-01', 1);
  assert.ok(res !== null);
  assert.equal(res.installments, 5);
  assert.equal(res.totalInvested, 5000);
  const expectedUnits = 1000 / 100 + 1000 / 105 + 1000 / 90 + 1000 / 100 + 1000 / 110;
  assert.ok(Math.abs(res.totalUnits - expectedUnits) < 1e-6);
  assert.ok(Math.abs(res.currentValue - expectedUnits * 110) < 1e-3);
});

test('calculateXirr solves exact known 10% annual return cleanly', () => {
  const xirr = calculateXirr([
    { date: '2024-01-01', amount: -1000 },
    { date: '2025-01-01', amount: 1100 },
  ]);
  assert.ok(xirr !== null && Math.abs(xirr - 10) < 0.1, `Expected ~10%, got ${xirr}`);
  assert.equal(calculateXirr([{ date: '2024-01-01', amount: -1000 }]), null);
});

test('calculateNavRiskMetrics identifies max drawdown, peak, trough, and recovery', () => {
  const metrics = calculateNavRiskMetrics(SAMPLE_SERIES);
  assert.ok(metrics.maxDrawdownPct !== null);
  // Peak 105 (2024-02-01) -> trough 90 (2024-03-01) => -14.29%
  assert.ok(Math.abs(metrics.maxDrawdownPct - ((90 / 105 - 1) * 100)) < 0.05);
  assert.equal(metrics.maxDrawdownPeakDate, '2024-02-01');
  assert.equal(metrics.maxDrawdownTroughDate, '2024-03-01');
  assert.equal(metrics.recoveredDate, '2024-05-01');
});
