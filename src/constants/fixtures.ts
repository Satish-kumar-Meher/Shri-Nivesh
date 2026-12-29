import type { AssetCategory, NewsFixtureItem, PortfolioPreviewRow, SchemeFixture } from '@/types';

/**
 * PHASE 1 EXPLICIT UI FIXTURES ONLY
 * ---------------------------------
 * No live NAVs, historical returns, expense ratios, AUMs, or stock holdings are
 * fabricated here. Scheme names & AMFI codes below were verified during Phase 0
 * directory lookups solely to test search, table, and routing UI.
 */
export const CATEGORY_DIRECTORY: {
  id: string;
  assetClass: AssetCategory;
  name: string;
  summary: string;
}[] = [
  {
    id: 'equity',
    assetClass: 'Equity',
    name: 'Equity Schemes',
    summary: 'Large Cap, Mid Cap, Small Cap, Flexi Cap, Multi Cap, ELSS, and sectoral categories.',
  },
  {
    id: 'debt',
    assetClass: 'Debt',
    name: 'Debt Schemes',
    summary: 'Liquid, Ultra Short, Corporate Bond, Gilt, and duration-managed fixed income.',
  },
  {
    id: 'hybrid',
    assetClass: 'Hybrid',
    name: 'Hybrid Schemes',
    summary: 'Balanced Advantage, Aggressive Hybrid, Multi Asset, and Arbitrage categories.',
  },
  {
    id: 'index-etf',
    assetClass: 'Index & ETF',
    name: 'Index Funds & ETFs',
    summary: 'Passive equity and debt schemes tracking market indices across plans.',
  },
  {
    id: 'solution',
    assetClass: 'Solution-Oriented',
    name: 'Solution-Oriented',
    summary: 'Lock-in retirement and children’s education mutual fund categories.',
  },
  {
    id: 'commodities',
    assetClass: 'Commodities',
    name: 'Gold & Commodities',
    summary: 'Gold and silver funds-of-funds and commodity-linked schemes.',
  },
];

export const SCHEME_DIRECTORY_FIXTURES: SchemeFixture[] = [
  {
    schemeCode: '122639',
    schemeName: 'Parag Parikh Flexi Cap Fund - Direct Plan - Growth',
    fundHouse: 'PPFAS Mutual Fund',
    assetClass: 'Equity',
    category: 'Flexi Cap',
    plan: 'Direct',
    option: 'Growth',
    isin: 'INF879O01027',
    fixtureNote: 'Metadata verified in Phase 0; live NAV loads in Phase 3',
  },
  {
    schemeCode: '122640',
    schemeName: 'Parag Parikh Flexi Cap Fund - Regular Plan - Growth',
    fundHouse: 'PPFAS Mutual Fund',
    assetClass: 'Equity',
    category: 'Flexi Cap',
    plan: 'Regular',
    option: 'Growth',
    isin: 'Pending live sync',
    fixtureNote: 'Metadata verified in Phase 0; live NAV loads in Phase 3',
  },
  {
    schemeCode: '125497',
    schemeName: 'SBI Small Cap Fund - Direct Plan - Growth',
    fundHouse: 'SBI Mutual Fund',
    assetClass: 'Equity',
    category: 'Small Cap',
    plan: 'Direct',
    option: 'Growth',
    isin: 'INF200K01T51',
    fixtureNote: 'Metadata verified in Phase 0; live NAV loads in Phase 3',
  },
  {
    schemeCode: '135762',
    schemeName: "Axis Children's Fund - Direct Plan - Growth Option",
    fundHouse: 'Axis Mutual Fund',
    assetClass: 'Solution-Oriented',
    category: "Children's Fund",
    plan: 'Direct',
    option: 'Growth',
    isin: 'INF846K01WO1',
    fixtureNote: 'Metadata verified in Phase 0; live NAV loads in Phase 3',
  },
  {
    schemeCode: '135759',
    schemeName: "Axis Children's Fund - Regular Plan - Growth Option",
    fundHouse: 'Axis Mutual Fund',
    assetClass: 'Solution-Oriented',
    category: "Children's Fund",
    plan: 'Regular',
    option: 'Growth',
    isin: 'INF846K01WJ1',
    fixtureNote: 'Metadata verified in Phase 0; live NAV loads in Phase 3',
  },
  {
    schemeCode: '143260',
    schemeName: 'Parag Parikh Liquid Fund - Regular Plan - Growth',
    fundHouse: 'PPFAS Mutual Fund',
    assetClass: 'Debt',
    category: 'Liquid',
    plan: 'Regular',
    option: 'Growth',
    isin: 'Pending live sync',
    fixtureNote: 'Metadata verified in Phase 0; live NAV loads in Phase 3',
  },
  {
    schemeCode: '153964',
    schemeName: 'Parag Parikh Flexi Cap Fund - Direct Plan - Monthly IDCW Payout',
    fundHouse: 'PPFAS Mutual Fund',
    assetClass: 'Equity',
    category: 'Flexi Cap',
    plan: 'Direct',
    option: 'IDCW',
    isin: 'Pending live sync',
    fixtureNote: 'Metadata verified in Phase 0; live NAV loads in Phase 3',
  },
  {
    schemeCode: '135765',
    schemeName: "Axis Children's Fund - Direct Plan - IDCW Option",
    fundHouse: 'Axis Mutual Fund',
    assetClass: 'Solution-Oriented',
    category: "Children's Fund",
    plan: 'Direct',
    option: 'IDCW',
    isin: 'INF846K01WP8',
    fixtureNote: 'Metadata verified in Phase 0; live NAV loads in Phase 3',
  },
  {
    schemeCode: '152136',
    schemeName: 'Helios Flexi Cap Fund - Regular Plan - Growth',
    fundHouse: 'Helios Mutual Fund',
    assetClass: 'Equity',
    category: 'Flexi Cap',
    plan: 'Regular',
    option: 'Growth',
    isin: 'INF0R8701012',
    fixtureNote: 'Metadata verified; live NAV loads in Phase 3',
  },
  {
    schemeCode: '147920',
    schemeName: 'ITI Small Cap Fund - Regular Plan - Growth',
    fundHouse: 'ITI Mutual Fund',
    assetClass: 'Equity',
    category: 'Small Cap',
    plan: 'Regular',
    option: 'Growth',
    isin: 'INF00XX01713',
    fixtureNote: 'Metadata verified; live NAV loads in Phase 3',
  },
  {
    schemeCode: '148489',
    schemeName: "SBI Children's Fund - Investment Plan - Regular Plan - Growth",
    fundHouse: 'SBI Mutual Fund',
    assetClass: 'Solution-Oriented',
    category: "Children's Fund",
    plan: 'Regular',
    option: 'Growth',
    isin: 'INF200KA1Q99',
    fixtureNote: 'Metadata verified; live NAV loads in Phase 3',
  },
];

export const PORTFOLIO_INPUT_FIXTURE: PortfolioPreviewRow[] = [
  {
    id: 'row-1',
    schemeCode: '122639',
    schemeName: 'Parag Parikh Flexi Cap Fund - Direct Plan - Growth',
    category: 'Flexi Cap',
    investedAmount: 500000,
    currentValue: 640000,
  },
  {
    id: 'row-2',
    schemeCode: '125497',
    schemeName: 'SBI Small Cap Fund - Direct Plan - Growth',
    category: 'Small Cap',
    investedAmount: 250000,
    currentValue: 310000,
  },
  {
    id: 'row-3',
    schemeCode: '143260',
    schemeName: 'Parag Parikh Liquid Fund - Regular Plan - Growth',
    category: 'Liquid',
    investedAmount: 250000,
    currentValue: 268000,
  },
];

export const NEWS_FIXTURE_PREVIEW: NewsFixtureItem[] = [
  {
    id: 'fixture-fin-1',
    title: 'Financial news stream connects via secure server proxy in Phase 5',
    summary:
      'Fixture notice: Finnhub market news will load server-side using a private environment key so no credentials are exposed to browsers.',
    source: 'Integration Notice · Fixture',
    publishedAt: '2026-12-12',
    feedType: 'financial',
    category: 'Markets',
  },
  {
    id: 'fixture-mf-1',
    title: 'Mutual fund news stream parses Value Research RSS directly in Phase 5',
    summary:
      'Fixture notice: Live mutual fund headlines, publication dates, and outbound publisher links will load through a cached server XML proxy.',
    source: 'Integration Notice · Fixture',
    publishedAt: '2026-12-12',
    feedType: 'mutual-fund',
    category: 'Mutual Funds',
  },
];
