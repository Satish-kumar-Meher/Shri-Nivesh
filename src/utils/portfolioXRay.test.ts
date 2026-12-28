import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzePortfolioOverview,
  autoDetectDisclosureMapping,
  autoDetectPortfolioMapping,
  computePortfolioRiskAnalytics,
  consolidatePortfolioHoldings,
  normalizeAssetClass,
  validateAndMapDisclosureRows,
  validateAndMapPortfolioRows,
  type PortfolioSchemeEntry,
  type SchemeDisclosure,
} from './portfolioXRay';
import type { NavDataPoint } from './mfReturns';

function makeNavSeries(
  startIso: string,
  days: number,
  startNav: number,
  dailyGrowth: (idx: number) => number
): NavDataPoint[] {
  const out: NavDataPoint[] = [];
  const start = new Date(`${startIso}T00:00:00Z`).getTime();
  let nav = startNav;
  for (let i = 0; i < days; i += 1) {
    const d = new Date(start + i * 86_400_000).toISOString().slice(0, 10);
    if (i > 0) nav *= 1 + dailyGrowth(i);
    out.push({ date: d, nav });
  }
  return out;
}

test('duplicate holdings inside the same scheme are summed and flagged', () => {
  const schemes: PortfolioSchemeEntry[] = [
    {
      id: '1',
      schemeCode: '122639',
      schemeName: 'Fund A',
      fundHouse: 'AMC A',
      category: 'Flexi Cap',
      assetClass: 'Equity',
      investedAmount: 100000,
      currentValue: 100000,
    },
  ];

  const disclosures: Record<string, SchemeDisclosure> = {
    '122639': {
      schemeCode: '122639',
      schemeName: 'Fund A',
      fileName: 'a.csv',
      disclosureDate: '2026-11-30',
      holdings: [
        { company: 'HDFC Bank Ltd', isin: 'INE040A01034', sector: 'Banking', marketCap: 'Large Cap', weightPct: 5 },
        { company: 'HDFC Bank Limited', isin: 'INE040A01034', sector: 'Banking', marketCap: 'Large Cap', weightPct: 3 },
      ],
    },
  };

  const result = consolidatePortfolioHoldings(schemes, disclosures);
  assert.equal(result.holdings.length, 1);
  assert.equal(result.duplicateRowsMerged, 1);
  assert.ok(Math.abs(result.holdings[0].portfolioWeightPct - 8) < 1e-6);
  assert.ok(Math.abs(result.holdings[0].exposureAmount - 8000) < 1e-2);
});

test('multiple funds holding the same company consolidate with weighted exposure & overlap matrix', () => {
  const schemes: PortfolioSchemeEntry[] = [
    {
      id: '1',
      schemeCode: '100001',
      schemeName: 'Fund A',
      fundHouse: 'AMC A',
      category: 'Flexi Cap',
      assetClass: 'Equity',
      investedAmount: 60000,
      currentValue: 60000, // 60% of portfolio
    },
    {
      id: '2',
      schemeCode: '100002',
      schemeName: 'Fund B',
      fundHouse: 'AMC B',
      category: 'Index Fund',
      assetClass: 'Equity',
      investedAmount: 40000,
      currentValue: 40000, // 40% of portfolio
    },
  ];

  const disclosures: Record<string, SchemeDisclosure> = {
    '100001': {
      schemeCode: '100001',
      schemeName: 'Fund A',
      fileName: 'a.csv',
      disclosureDate: '2026-11-30',
      holdings: [
        { company: 'Infosys Ltd', isin: 'INE009A01021', sector: 'IT', marketCap: 'Large Cap', weightPct: 10 },
        { company: 'Bajaj Finance', isin: 'INE296A01024', sector: 'Financials', marketCap: 'Large Cap', weightPct: 5 },
      ],
    },
    '100002': {
      schemeCode: '100002',
      schemeName: 'Fund B',
      fileName: 'b.csv',
      disclosureDate: '2026-10-31',
      holdings: [
        // Name fallback matching with different casing/suffix
        { company: 'Infosys Limited', isin: 'INE009A01021', sector: 'IT', marketCap: 'Large Cap', weightPct: 6 },
        { company: 'TCS', isin: 'INE467B01029', sector: 'IT', marketCap: 'Large Cap', weightPct: 8 },
      ],
    },
  };

  const xray = consolidatePortfolioHoldings(schemes, disclosures);
  const infy = xray.holdings.find((h) => h.isin === 'INE009A01021');
  assert.ok(infy);
  assert.equal(infy.fundCount, 2);
  // 0.6 * 10% + 0.4 * 6% = 8.4% -> ₹8,400
  assert.ok(Math.abs(infy.portfolioWeightPct - 8.4) < 1e-6);
  assert.ok(Math.abs(infy.exposureAmount - 8400) < 1e-2);
  // Overlap = min(10, 6) = 6%
  assert.ok(Math.abs(xray.overlapMatrix.matrix['100001']['100002'] - 6) < 1e-6);
  assert.equal(xray.overlapMatrix.pairs[0].dateMismatch, true);
  assert.equal(xray.overlapMatrix.pairs[0].commonCount, 1);
  assert.equal(xray.overlapMatrix.pairs[0].uniqueCountA, 1);
  assert.equal(xray.overlapMatrix.pairs[0].uniqueCountB, 1);
});

test('missing portfolio disclosures yield accurate partial coverage with zero fabrication', () => {
  const schemes: PortfolioSchemeEntry[] = [
    {
      id: '1',
      schemeCode: '100001',
      schemeName: 'Disclosed Fund',
      fundHouse: 'AMC A',
      category: 'Flexi Cap',
      assetClass: 'Equity',
      investedAmount: 50000,
      currentValue: 50000,
    },
    {
      id: '2',
      schemeCode: '100002',
      schemeName: 'No Disclosure Fund',
      fundHouse: 'AMC B',
      category: 'Mid Cap',
      assetClass: 'Equity',
      investedAmount: 50000,
      currentValue: 50000,
    },
  ];

  const overview = analyzePortfolioOverview(schemes, [], {});
  assert.equal(overview.disclosureCoveragePct, 0);
  assert.equal(overview.coveredSchemeCount, 0);

  const xray = consolidatePortfolioHoldings(schemes, {
    '100001': {
      schemeCode: '100001',
      schemeName: 'Disclosed Fund',
      fileName: 'd.csv',
      disclosureDate: '2026-11-30',
      holdings: [{ company: 'TCS', isin: 'INE467B01029', sector: 'IT', marketCap: 'Large Cap', weightPct: 10 }],
    },
  });
  assert.equal(xray.coveragePct, 50);
  assert.equal(xray.uncoveredValue, 50000);
  assert.equal(xray.sectors.length, 1);
  assert.equal(xray.sectors[0].sector, 'IT');
  // 50% portfolio * 10% weight = 5% of total portfolio
  assert.ok(Math.abs(xray.holdings[0].portfolioWeightPct - 5) < 1e-6);
});

test('unknown asset classes bucket cleanly into Unclassified without misclassifying as Equity', () => {
  assert.equal(normalizeAssetClass('Cryptic Custom Mandate'), 'Unclassified');
  assert.equal(normalizeAssetClass('Liquid Fund'), 'Debt');
  assert.equal(normalizeAssetClass('Aggressive Hybrid Fund'), 'Hybrid');
  assert.equal(normalizeAssetClass('Flexi Cap Fund'), 'Equity');
  assert.equal(normalizeAssetClass('T-Bill Cash Pool'), 'Cash');
  assert.equal(normalizeAssetClass('Gold Savings Fund'), 'Other');
});

test('risk analytics handle different NAV inception dates strictly on overlapping window & correlation', () => {
  const schemes: PortfolioSchemeEntry[] = [
    {
      id: '1',
      schemeCode: 'A',
      schemeName: 'Older Fund',
      fundHouse: 'AMC A',
      category: 'Flexi Cap',
      assetClass: 'Equity',
      investedAmount: 50000,
      currentValue: 50000,
    },
    {
      id: '2',
      schemeCode: 'B',
      schemeName: 'Newer Fund',
      fundHouse: 'AMC B',
      category: 'Index Fund',
      assetClass: 'Equity',
      investedAmount: 50000,
      currentValue: 50000,
    },
  ];

  // Fund A starts 2022-01-01 (600 days), Fund B starts 2023-01-01 (400 days)
  // Drive growth strictly by calendar day index so shared days have identical returns
  const navA = makeNavSeries('2022-01-01', 600, 100, (i) => (i % 2 === 0 ? 0.005 : -0.003));
  const navB = makeNavSeries('2023-01-01', 400, 50, (i) => ((i + 365) % 2 === 0 ? 0.005 : -0.003));
  const navInv = makeNavSeries('2023-01-01', 400, 75, (i) => ((i + 365) % 2 === 0 ? -0.005 : 0.003));

  const risk = computePortfolioRiskAnalytics(
    [
      ...schemes,
      {
        id: '3',
        schemeCode: 'C',
        schemeName: 'Inverse Fund',
        fundHouse: 'AMC C',
        category: 'Index Fund',
        assetClass: 'Equity',
        investedAmount: 50000,
        currentValue: 50000,
      },
    ],
    { A: navA, B: navB, C: navInv },
    6.5
  );
  assert.ok(risk);
  assert.equal(risk.commonStartDate, '2023-01-01');
  assert.ok(risk.annualizedVolatilityPct !== null && risk.annualizedVolatilityPct > 0);
  // Identical return pattern across shared days => Pearson correlation = +1.0; opposite => -1.0
  assert.ok(risk.correlation.values.A.B !== null);
  assert.ok(Math.abs(risk.correlation.values.A.B! - 1) < 1e-6);
  assert.ok(risk.correlation.values.A.C !== null);
  assert.ok(Math.abs(risk.correlation.values.A.C! - -1) < 1e-6);
  assert.ok(risk.limitations.length >= 2);
});

test('upload validation catches invalid numbers, negative units, missing columns, and malformed ISINs', () => {
  const headers = ['Scheme Name', 'AMFI Code', 'Units', 'Invested', 'Current Value', 'Date'];
  const mapping = autoDetectPortfolioMapping(headers);
  assert.equal(mapping.schemeName, 'Scheme Name');
  assert.equal(mapping.units, 'Units');

  const preview = validateAndMapPortfolioRows(
    [
      { 'Scheme Name': 'Parag Parikh Flexi Cap', 'AMFI Code': '122639', Units: '100.5', Invested: '8000', 'Current Value': '9700', Date: '15-Jan-2024' },
      { 'Scheme Name': 'Bad Units Fund', 'AMFI Code': '120716', Units: '-10', Invested: '5000', 'Current Value': '5500', Date: '' },
      { 'Scheme Name': 'Bad Amount Fund', 'AMFI Code': '120503', Units: '50', Invested: 'abc', 'Current Value': '4000', Date: '' },
      { 'Scheme Name': 'Total', 'AMFI Code': '', Units: '', Invested: '13000', 'Current Value': '15200', Date: '' },
    ],
    mapping
  );

  assert.equal(preview.validRows.length, 1);
  assert.equal(preview.validRows[0].purchaseDate, '2024-01-15');
  assert.equal(preview.errors.length, 2);
  assert.equal(preview.warnings.length, 1);

  const discMap = autoDetectDisclosureMapping(['Company', 'ISIN', 'Sector', 'Market Cap', 'Weight %']);
  const discPreview = validateAndMapDisclosureRows(
    [
      { Company: 'HDFC Bank', ISIN: 'BADISIN', Sector: 'Banking', 'Market Cap': 'Large Cap', 'Weight %': '8.5%' },
      { Company: 'Broken Weight', ISIN: 'INE009A01021', Sector: 'IT', 'Market Cap': 'Large', 'Weight %': '120' },
    ],
    discMap
  );
  assert.equal(discPreview.validRows.length, 1);
  assert.equal(discPreview.validRows[0].isin, null);
  assert.equal(discPreview.errors.length, 1);
  assert.ok(discPreview.warnings.some((w) => w.includes('ISIN')));
});
