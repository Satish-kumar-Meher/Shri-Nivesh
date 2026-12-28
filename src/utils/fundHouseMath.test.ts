import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assignQuartileDescending,
  buildFundHouseDetail,
  buildFundHouseDirectory,
  computeAmcLiveStats,
  computeCrossAmcPeerStats,
  computeFundHouseAumCoverage,
  computeMedian,
  formatAumCr,
  getPlanSchemeCode,
  groupSchemesIntoFamilies,
  isOpenEndedScheme,
  mapToFundHouseCategory,
  normalizeBaseSchemeName,
  slugifyAmcName,
  stripAmcSuffix,
} from './fundHouseMath';
import type { DirectoryScheme, SchemeMetricsSummary } from '../types';

function makeScheme(overrides: Partial<DirectoryScheme>): DirectoryScheme {
  return {
    schemeCode: '100001',
    schemeName: 'SBI Bluechip Fund',
    fullName: 'SBI Bluechip Fund - Direct Plan - Growth',
    fundHouse: 'SBI Mutual Fund',
    schemeType: 'Open Ended Schemes',
    schemeCategory: 'Equity Scheme - Large Cap Fund',
    subCategory: 'Large Cap Fund',
    assetClass: 'Equity',
    plan: 'Direct',
    option: 'Growth',
    isinGrowth: 'INF200K01QX4',
    isinDivReinvestment: null,
    latestNav: 92.45,
    latestNavDate: '2026-12-10',
    source: 'AMFI_OFFICIAL',
    ...overrides,
  };
}

test('stripAmcSuffix and slugifyAmcName produce clean readable slugs', () => {
  assert.equal(stripAmcSuffix('SBI Mutual Fund'), 'SBI');
  assert.equal(slugifyAmcName('SBI Mutual Fund'), 'sbi');
  assert.equal(slugifyAmcName('ICICI Prudential Mutual Fund'), 'icici-prudential');
  assert.equal(slugifyAmcName('Aditya Birla Sun Life Mutual Fund'), 'aditya-birla-sun-life');
  assert.equal(slugifyAmcName('360 ONE Mutual Fund'), '360-one');
});

test('isOpenEndedScheme excludes close-ended schemes, interval funds, and FMPs', () => {
  assert.equal(isOpenEndedScheme(makeScheme({ schemeType: 'Open Ended Schemes' })), true);
  assert.equal(isOpenEndedScheme(makeScheme({ schemeType: 'Close Ended Schemes' })), false);
  assert.equal(isOpenEndedScheme(makeScheme({ schemeType: 'Interval Fund Schemes' })), false);
  assert.equal(
    isOpenEndedScheme(makeScheme({ schemeName: 'SBI Fixed Maturity Plan (FMP) - Series 49' })),
    false
  );
});

test('mapToFundHouseCategory distinguishes Gold/Silver, SIF, and core asset classes', () => {
  assert.equal(mapToFundHouseCategory(makeScheme({ assetClass: 'Equity' })), 'Equity');
  assert.equal(mapToFundHouseCategory(makeScheme({ assetClass: 'Hybrid' })), 'Hybrid');
  assert.equal(mapToFundHouseCategory(makeScheme({ assetClass: 'Debt' })), 'Debt');
  assert.equal(mapToFundHouseCategory(makeScheme({ assetClass: 'Index & ETF' })), 'Index & ETF');
  assert.equal(
    mapToFundHouseCategory(
      makeScheme({
        assetClass: 'Commodities',
        schemeCategory: 'Other Scheme - Gold ETF',
        schemeName: 'SBI Gold ETF',
      })
    ),
    'Gold & Silver'
  );
  assert.equal(
    mapToFundHouseCategory(
      makeScheme({
        assetClass: 'Solution-Oriented',
        schemeCategory: 'Solution Oriented Scheme - Retirement Fund',
      })
    ),
    'Solution-oriented'
  );
  assert.equal(
    mapToFundHouseCategory(
      makeScheme({
        assetClass: 'Other',
        schemeCategory: 'Specialized Investment Fund (SIF)',
      })
    ),
    'SIF'
  );
});

test('normalizeBaseSchemeName collapses Direct/Regular and Growth/IDCW suffixes', () => {
  assert.equal(
    normalizeBaseSchemeName('SBI Bluechip Fund - Direct Plan - Growth Option'),
    'SBI Bluechip Fund'
  );
  assert.equal(
    normalizeBaseSchemeName('SBI Bluechip Fund - Regular Plan - IDCW Payout'),
    'SBI Bluechip Fund'
  );
  assert.equal(
    normalizeBaseSchemeName('HDFC Balanced Advantage Fund - Growth'),
    'HDFC Balanced Advantage Fund'
  );
});

test('groupSchemesIntoFamilies deduplicates variants and prefers Growth over IDCW', () => {
  const variants: DirectoryScheme[] = [
    makeScheme({ schemeCode: '101', plan: 'Direct', option: 'IDCW', schemeName: 'SBI Bluechip Fund - Direct Plan - IDCW' }),
    makeScheme({ schemeCode: '102', plan: 'Direct', option: 'Growth', schemeName: 'SBI Bluechip Fund - Direct Plan - Growth' }),
    makeScheme({ schemeCode: '103', plan: 'Regular', option: 'Growth', schemeName: 'SBI Bluechip Fund - Regular Plan - Growth' }),
    makeScheme({ schemeCode: '104', plan: 'Regular', option: 'IDCW', schemeName: 'SBI Bluechip Fund - Regular Plan - IDCW' }),
  ];

  const families = groupSchemesIntoFamilies(variants);
  assert.equal(families.length, 1);
  assert.equal(families[0].direct?.schemeCode, '102');
  assert.equal(families[0].regular?.schemeCode, '103');
  assert.equal(getPlanSchemeCode(families[0], 'Direct'), '102');
  assert.equal(getPlanSchemeCode(families[0], 'Regular'), '103');
});

test('buildFundHouseDirectory excludes closed-ended FMPs by default and supports includeClosedEnded', () => {
  const allSchemes: DirectoryScheme[] = [
    makeScheme({ schemeCode: '101', fundHouse: 'SBI Mutual Fund', schemeType: 'Open Ended Schemes' }),
    makeScheme({ schemeCode: '102', fundHouse: 'SBI Mutual Fund', schemeType: 'Close Ended Schemes', schemeName: 'SBI FMP 1' }),
    makeScheme({ schemeCode: '201', fundHouse: 'HDFC Mutual Fund', schemeName: 'HDFC Large Cap', schemeType: 'Open Ended Schemes' }),
  ];

  const defaultDir = buildFundHouseDirectory(allSchemes);
  assert.equal(defaultDir.summary.totalFunds, 2);
  assert.equal(defaultDir.summary.closedEndedExcluded, 1);
  assert.equal(defaultDir.items[0].totalAumCr, null);
  assert.equal(formatAumCr(null), '—');

  const withClosed = buildFundHouseDirectory(allSchemes, { includeClosedEnded: true });
  assert.equal(withClosed.summary.totalFunds, 3);
  assert.equal(withClosed.summary.closedEndedExcluded, 0);
});

test('computeMedian, assignQuartileDescending, and computeCrossAmcPeerStats calculate real quartiles across AMCs', () => {
  assert.equal(computeMedian([10, 20, 30]), 20);
  assert.equal(computeMedian([10, 20, 30, 40]), 25);
  assert.equal(assignQuartileDescending(20, [20, 15, 10]), null); // < 4 peers
  assert.equal(assignQuartileDescending(25, [25, 18, 12, 5]), 1);
  assert.equal(assignQuartileDescending(18, [25, 18, 12, 5]), 2);
  assert.equal(assignQuartileDescending(12, [25, 18, 12, 5]), 3);
  assert.equal(assignQuartileDescending(5, [25, 18, 12, 5]), 4);

  const schemes: DirectoryScheme[] = [
    makeScheme({ schemeCode: '101', fundHouse: 'SBI Mutual Fund', schemeName: 'SBI Large Cap', subCategory: 'Large Cap Fund' }),
    makeScheme({ schemeCode: '201', fundHouse: 'HDFC Mutual Fund', schemeName: 'HDFC Large Cap', subCategory: 'Large Cap Fund' }),
    makeScheme({ schemeCode: '301', fundHouse: 'Axis Mutual Fund', schemeName: 'Axis Large Cap', subCategory: 'Large Cap Fund' }),
    makeScheme({ schemeCode: '401', fundHouse: 'Kotak Mutual Fund', schemeName: 'Kotak Large Cap', subCategory: 'Large Cap Fund' }),
    makeScheme({
      schemeCode: '501',
      fundHouse: 'SBI Mutual Fund',
      schemeName: 'SBI Nifty 50 Index Fund',
      assetClass: 'Index & ETF',
      subCategory: 'Large Cap Fund',
    }),
  ];

  const metrics = {
    '101': { cagr3YPct: 18, cagr5YPct: 16 },
    '201': { cagr3YPct: 14, cagr5YPct: 13 },
    '301': { cagr3YPct: 10, cagr5YPct: 9 },
    '401': { cagr3YPct: 6, cagr5YPct: 5 },
    '501': { cagr3YPct: 12, cagr5YPct: 11 }, // Index & ETF must be excluded from active quartiles
  };

  const peer = computeCrossAmcPeerStats('sbi', schemes, metrics, 'Direct');
  assert.equal(peer.bySchemeCode['101'].quartile3Y, 1);
  assert.equal(peer.bySchemeCode['101'].median3YPct, 12);
  assert.equal(peer.bySchemeCode['101'].vsMedian3YPts, 6);
  assert.equal(peer.bySchemeCode['501'], undefined); // passive excluded
  assert.equal(peer.periods[0].topHalfCount, 1);
  assert.equal(peer.periods[0].totalRanked, 1);
  assert.equal(peer.periods[0].beatMedianCount, 1);
});

test('computeAmcLiveStats computes average CAGR and identifies top 3Y performer', () => {
  const families = groupSchemesIntoFamilies([
    makeScheme({ schemeCode: '101', schemeName: 'SBI Alpha' }),
    makeScheme({ schemeCode: '102', schemeName: 'SBI Beta' }),
  ]);

  const makeMetric = (code: string, cagr3Y: number, cagr5Y: number, yrs: number): SchemeMetricsSummary => ({
    schemeCode: code,
    inceptionDate: '2016-01-01',
    latestDate: '2026-12-10',
    trackRecordYears: yrs,
    return1YPct: 10,
    cagr3YPct: cagr3Y,
    cagr5YPct: cagr5Y,
    cagr10YPct: null,
    volatilityPct: 12,
    maxDrawdownPct: -20,
    consistency3YPosPct: 90,
    observationCount: 1000,
    status: 'ok',
  });

  const stats = computeAmcLiveStats(
    families,
    {
      '101': makeMetric('101', 12, 11, 10),
      '102': makeMetric('102', 20, 17, 6),
    },
    'Direct'
  );
  assert.equal(stats.avg3YCagr, 16);
  assert.equal(stats.avg5YCagr, 14);
  assert.equal(stats.top3YFund?.schemeCode, '102');
  assert.equal(stats.longestFund?.schemeCode, '101');
});

test('buildFundHouseDetail and computeFundHouseAumCoverage work when real AUM is provided', () => {
  const allSchemes: DirectoryScheme[] = [
    makeScheme({ schemeCode: '101', fundHouse: 'SBI Mutual Fund', schemeName: 'SBI Equity A', assetClass: 'Equity', subCategory: 'Large Cap Fund' }),
    makeScheme({ schemeCode: '102', fundHouse: 'SBI Mutual Fund', schemeName: 'SBI Liquid B', assetClass: 'Debt', subCategory: 'Liquid Fund' }),
    makeScheme({ schemeCode: '201', fundHouse: 'HDFC Mutual Fund', schemeName: 'HDFC Equity C', assetClass: 'Equity', subCategory: 'Flexi Cap Fund' }),
  ];

  const aumMap = new Map([
    ['101', { aumCr: 60000, asOfDate: '2026-11-30' }],
    ['102', { aumCr: 20000, asOfDate: '2026-11-30' }],
    ['201', { aumCr: 40000, asOfDate: '2026-11-30' }],
  ]);

  const detail = buildFundHouseDetail('sbi', allSchemes, { aumByScheme: aumMap });
  assert.ok(detail);
  assert.equal(detail.summary.totalAumCr, 80000);
  assert.equal(detail.summary.largestFund?.schemeName, 'SBI Equity A');
  assert.equal(detail.summary.biggestCategoryByAum?.category, 'Equity');
  assert.equal(formatAumCr(80000), '₹80,000 Cr');
  assert.equal(computeFundHouseAumCoverage(detail.schemes).isPartial, false);
  assert.equal(
    computeFundHouseAumCoverage([{ aumCr: 1500 }, { aumCr: null }, { aumCr: 500 }]).isPartial,
    true
  );
});
