import test from 'node:test';
import assert from 'node:assert/strict';
import type { NavDataPoint } from './mfReturns';
import {
  buildComparisonAnalysis,
  calculateDetailedSipBacktest,
  calculateMultiFundSwpBacktest,
  calculatePointToPointReturns,
  calculatePortfolioOverlap,
  calculateRollingReturns,
  detectDrawdownEvents,
  parseHoldingsCsv,
} from './researchMath';

/** Generates deterministic daily NAV series compounding at exact annual rate (Actual/365.25). */
function makeSyntheticSeries(
  startIso: string,
  days: number,
  annualRatePct: number,
  startNav = 100
): NavDataPoint[] {
  const out: NavDataPoint[] = [];
  const startMs = Date.parse(`${startIso}T00:00:00Z`);
  for (let i = 0; i <= days; i += 1) {
    const dt = new Date(startMs + i * 86_400_000);
    const iso = dt.toISOString().slice(0, 10);
    const nav = startNav * Math.pow(1 + annualRatePct / 100, i / 365.25);
    out.push({ date: iso, nav });
  }
  return out;
}

test('buildComparisonAnalysis aligns overlapping date windows and preserves CAGR', () => {
  const fundA = makeSyntheticSeries('2020-01-01', 1100, 10, 50);
  const fundB = makeSyntheticSeries('2021-01-01', 735, 15, 20);
  const res = buildComparisonAnalysis(
    [
      { schemeCode: '111111', label: 'Fund A', points: fundA },
      { schemeCode: '222222', label: 'Fund B', points: fundB },
    ],
    10000
  );
  assert.ok(res);
  assert.equal(res.commonStartDate, '2021-01-01');
  const sumA = res.summaries.find((s) => s.schemeCode === '111111')!;
  const sumB = res.summaries.find((s) => s.schemeCode === '222222')!;
  assert.ok(Math.abs((sumA.cagrPct ?? 0) - 10) < 0.05);
  assert.ok(Math.abs((sumB.cagrPct ?? 0) - 15) < 0.05);
  assert.ok(sumB.endingValue > sumA.endingValue);
});

test('calculateDetailedSipBacktest handles quarterly frequency and annual step-up', () => {
  const pts = makeSyntheticSeries('2022-01-01', 730, 12, 100);
  const res = calculateDetailedSipBacktest(pts, 10000, '2022-01-01', '2023-12-31', 5, 'quarterly', 10);
  assert.ok(res);
  // Year 1: 4 x 10000 = 40000; Year 2: 4 x 11000 = 44000
  assert.equal(res.installments, 8);
  assert.ok(Math.abs(res.totalInvested - 84000) < 0.01);
  assert.ok(Math.abs((res.xirrPct ?? 0) - 12) < 0.5);
  assert.equal(res.ledger.length, 8);
});

test('calculateRollingReturns rejects insufficient history and matches constant CAGR exactly', () => {
  const shortPts = makeSyntheticSeries('2024-01-01', 400, 10);
  assert.equal(calculateRollingReturns(shortPts, 3), null);

  const longPts = makeSyntheticSeries('2018-01-01', 2000, 12);
  const rolling = calculateRollingReturns(longPts, 3, 10);
  assert.ok(rolling);
  assert.ok(Math.abs(rolling.meanPct - 12) < 0.05);
  assert.ok(Math.abs(rolling.medianPct - 12) < 0.05);
  assert.equal(rolling.positivePct, 100);
  assert.equal(rolling.aboveTargetPct, 100);
});

test('detectDrawdownEvents extracts peak, trough, recovery, and unrecovered states', () => {
  const pts: NavDataPoint[] = [
    { date: '2020-01-01', nav: 100 },
    { date: '2020-02-01', nav: 110 },
    { date: '2020-03-23', nav: 77 }, // -30% from 110
    { date: '2020-09-01', nav: 110 }, // recovered
    { date: '2021-01-01', nav: 120 },
    { date: '2021-06-01', nav: 96 }, // -20% ongoing unrecovered
  ];
  const events = detectDrawdownEvents(pts, 10);
  assert.equal(events.length, 2);
  assert.equal(events[0].peakDate, '2020-02-01');
  assert.equal(events[0].troughDate, '2020-03-23');
  assert.equal(events[0].recoveryDate, '2020-09-01');
  assert.ok(Math.abs(events[0].drawdownPct - -30) < 0.01);
  assert.equal(events[0].isRecovered, true);

  assert.equal(events[1].peakDate, '2021-01-01');
  assert.equal(events[1].isRecovered, false);
  assert.equal(events[1].recoveryDate, null);
});

test('calculateMultiFundSwpBacktest handles proportional redemptions and corpus depletion cleanly', () => {
  const flatPts = makeSyntheticSeries('2023-01-01', 400, 0, 100);
  // ₹50,000 corpus withdrawing ₹20,000/month -> completes 2 full months (40k) + partial 3rd month (10k), shortfall 10k
  const res = calculateMultiFundSwpBacktest(
    [
      { schemeCode: 'A', label: 'A', weightPct: 50, points: flatPts },
      { schemeCode: 'B', label: 'B', weightPct: 50, points: flatPts },
    ],
    50000,
    20000,
    '2023-01-01',
    '2023-12-31',
    5,
    0
  );
  assert.ok(res);
  assert.equal(res.isDepleted, true);
  assert.ok(Math.abs(res.totalWithdrawn - 50000) < 0.01);
  assert.ok(Math.abs(res.totalShortfall - 10000) < 0.01);
  assert.ok(res.endingValue < 0.01);
});

test('calculatePointToPointReturns snaps holiday/weekend dates and computes exact return', () => {
  const pts: NavDataPoint[] = [
    { date: '2023-01-02', nav: 50 }, // Monday after Sunday Jan 1
    { date: '2024-01-02', nav: 60 },
  ];
  const res = calculatePointToPointReturns(pts, '2023-01-01', '2024-01-03', 100000);
  assert.ok(res);
  assert.equal(res.actualStartDate, '2023-01-02');
  assert.equal(res.actualEndDate, '2024-01-02');
  assert.ok(Math.abs(res.endingValue - 120000) < 0.01);
  assert.ok(Math.abs(res.absoluteReturnPct - 20) < 0.01);
  assert.ok(Math.abs((res.cagrPct ?? 0) - 20) < 0.1);
});

test('calculatePortfolioOverlap computes exact Σ min(wA, wB) and parses CSV cleanly', () => {
  const csvA = `Company,ISIN,Sector,Weight
HDFC Bank Ltd,INE040A01034,Financials,8.5
Infosys Limited,INE009A01021,IT,6.0
TCS Ltd,INE467B01029,IT,4.0`;
  const csvB = `Security,ISIN,Sector,Weight%
HDFC Bank,INE040A01034,Financials,5.0%
Infosys,INE009A01021,IT,7.5%
Reliance Industries,INE002A01018,Energy,9.0%`;

  const parsedA = parseHoldingsCsv(csvA);
  const parsedB = parseHoldingsCsv(csvB);
  assert.equal(parsedA.droppedRows, 0);
  assert.equal(parsedB.droppedRows, 0);

  const overlap = calculatePortfolioOverlap(parsedA.holdings, parsedB.holdings);
  // Common: HDFC Bank min(8.5, 5.0)=5.0 + Infosys min(6.0, 7.5)=6.0 => 11.0%
  assert.ok(Math.abs(overlap.totalOverlapPct - 11.0) < 0.001);
  assert.equal(overlap.commonCount, 2);
  assert.equal(overlap.uniqueCountA, 1);
  assert.equal(overlap.uniqueCountB, 1);
});
