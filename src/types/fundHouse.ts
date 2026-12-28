export type FundHouseCategoryKey =
  | 'Equity'
  | 'Hybrid'
  | 'Debt'
  | 'Index & ETF'
  | 'Gold & Silver'
  | 'Solution-oriented'
  | 'SIF'
  | 'Other';

export const FUND_HOUSE_CATEGORY_ORDER: readonly FundHouseCategoryKey[] = [
  'Equity',
  'Hybrid',
  'Debt',
  'Index & ETF',
  'Gold & Silver',
  'Solution-oriented',
  'SIF',
  'Other',
] as const;

/**
 * Distinct ShriNivesh-harmonized category colors (forest, teal, amber, slate, olive, burgundy, muted stone)
 */
export const FUND_HOUSE_CATEGORY_COLORS: Record<FundHouseCategoryKey, string> = {
  Equity: '#193d35',
  Hybrid: '#d99a55',
  Debt: '#3d7068',
  'Index & ETF': '#6b7280',
  'Gold & Silver': '#b8860b',
  'Solution-oriented': '#4f6d5a',
  SIF: '#9f4a54',
  Other: '#a6a29a',
};

export type FundHousePlanFilter = 'Direct' | 'Regular';

export interface FundHouseDataAvailability {
  aumAvailable: boolean;
  aumNote: string;
  benchmarkAvailable: boolean;
  benchmarkNote: string;
  peerQuartilesAvailable: boolean;
  peerQuartilesNote: string;
  returnsSource: string;
  directorySource: string;
}

export interface FundHouseDirectoryRow {
  slug: string;
  name: string;
  shortName: string;
  totalAumCr: number | null;
  aumSharePct: number | null;
  fundSharePct: number;
  aumRank: number | null;
  lineupRank: number;
  aumCoveredSchemes: number;
  fundCount: number;
  variantCount: number;
  closedEndedExcluded: number;
  categoryCounts: Record<FundHouseCategoryKey, number>;
  categoryAumCr: Record<FundHouseCategoryKey, number | null>;
  latestNavDate: string | null;
  hasVerifiedWebsite: boolean;
}

export interface FundHouseDirectorySummary {
  totalAmcs: number;
  totalFunds: number;
  totalVariants: number;
  closedEndedExcluded: number;
  includeClosedEnded: boolean;
  totalAumCr: number | null;
  aumCoveredAmcs: number;
  aumCoveredFunds: number;
  latestNavDate: string | null;
  aumAsOfDate: string | null;
}

export interface FundHouseDirectoryResponse {
  items: FundHouseDirectoryRow[];
  summary: FundHouseDirectorySummary;
  availability: FundHouseDataAvailability;
  fetchedAt: string;
  isStale: boolean;
}

export interface FundHouseSchemeVariant {
  schemeCode: string;
  fullName: string;
  latestNav: number | null;
  latestNavDate: string | null;
  option: 'Growth' | 'IDCW' | 'Bonus' | 'Unknown';
  isinGrowth: string | null;
}

export interface FundHouseSchemeRow {
  familyId: string;
  schemeName: string;
  category: FundHouseCategoryKey;
  subCategory: string;
  rawCategory: string;
  schemeType: string;
  aumCr: number | null;
  aumDate: string | null;
  direct: FundHouseSchemeVariant | null;
  regular: FundHouseSchemeVariant | null;
  primarySchemeCode: string;
  latestNavDate: string | null;
}

export interface FundHouseCategoryAllocationItem {
  category: FundHouseCategoryKey;
  fundCount: number;
  fundSharePct: number;
  aumCr: number | null;
  aumSharePct: number | null;
}

export interface FundHouseTopSubCategoryItem {
  subCategory: string;
  category: FundHouseCategoryKey;
  fundCount: number;
  fundSharePct: number;
  aumCr: number | null;
  aumSharePct: number | null;
}

export interface FundHouseOfficialLinks {
  websiteUrl: string | null;
  factsheetUrl: string | null;
  portfolioDisclosureUrl: string | null;
  verifiedSourceNote: string | null;
}

export interface FundHouseSchemePeerRank {
  schemeCode: string;
  subCategory: string;
  peerCount3Y: number;
  peerCount5Y: number;
  median3YPct: number | null;
  median5YPct: number | null;
  vsMedian3YPts: number | null;
  vsMedian5YPts: number | null;
  quartile3Y: 1 | 2 | 3 | 4 | null;
  quartile5Y: 1 | 2 | 3 | 4 | null;
}

export interface FundHousePeerPeriodSummary {
  period: '3Y' | '5Y';
  available: boolean;
  quartileCounts: [number, number, number, number]; // [Q1, Q2, Q3, Q4]
  topHalfCount: number;
  totalRanked: number;
  beatMedianCount: number;
  totalComparedMedian: number;
}

export interface FundHousePeerResponse {
  amcSlug: string;
  plan: FundHousePlanFilter;
  periods: FundHousePeerPeriodSummary[];
  bySchemeCode: Record<string, FundHouseSchemePeerRank>;
  evaluatedPeers: number;
  totalPeers: number;
  computedAt: string;
  source: string;
}

export interface FundHouseSummaryStats {
  totalAumCr: number | null;
  aumRank: number | null;
  lineupRank: number;
  totalAmcs: number;
  aumSharePct: number | null;
  fundSharePct: number;
  aumAsOfDate: string | null;
  aumCoveredFunds: number;
  totalFunds: number;
  totalVariants: number;
  closedEndedExcluded: number;
  categoryCounts: Record<FundHouseCategoryKey, number>;
  largestFund: {
    schemeCode: string;
    schemeName: string;
    aumCr: number;
    category: FundHouseCategoryKey;
  } | null;
  biggestCategoryByFunds: {
    category: FundHouseCategoryKey;
    fundCount: number;
    sharePct: number;
  } | null;
  biggestCategoryByAum: {
    category: FundHouseCategoryKey;
    aumCr: number;
    sharePct: number;
  } | null;
  latestNavDate: string | null;
}

export interface FundHouseDetailResponse {
  slug: string;
  name: string;
  shortName: string;
  summary: FundHouseSummaryStats;
  categoryAllocation: FundHouseCategoryAllocationItem[];
  topSubCategories: FundHouseTopSubCategoryItem[];
  schemes: FundHouseSchemeRow[];
  officialLinks: FundHouseOfficialLinks | null;
  availability: FundHouseDataAvailability;
  fetchedAt: string;
  isStale: boolean;
}
