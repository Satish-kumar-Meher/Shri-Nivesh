export type PlanType = 'Direct' | 'Regular';
export type OptionType = 'Growth' | 'IDCW';
export type AssetCategory =
  | 'Equity'
  | 'Debt'
  | 'Hybrid'
  | 'Index & ETF'
  | 'Solution-Oriented'
  | 'Commodities';

export type DataProvenanceLabel =
  | 'Fixture Preview'
  | 'Assumed-Return Illustration'
  | 'Pending Live Integration';

export interface NavItemChild {
  label: string;
  description: string;
  to: string;
}

export interface NavItem {
  label: string;
  to: string;
  children?: NavItemChild[];
}

export interface SchemeFixture {
  schemeCode: string;
  schemeName: string;
  fundHouse: string;
  assetClass: AssetCategory;
  category: string;
  plan: PlanType;
  option: OptionType;
  isin: string;
  fixtureNote: string;
}

export interface NewsFixtureItem {
  id: string;
  title: string;
  summary: string;
  source: string;
  publishedAt: string;
  feedType: 'financial' | 'mutual-fund';
  category: string;
}

export interface NewsArticle {
  id: string;
  title: string;
  summary: string;
  url: string;
  source: string;
  category: string;
  publishedAt: string | null;
  imageUrl: string | null;
  feedType: 'financial' | 'mutual-fund';
}

export interface NewsFeedResponse {
  articles: NewsArticle[];
  total?: number;
  categories?: string[];
  publishers?: string[];
  provider: string;
  configured: boolean;
  isStale?: boolean;
  fetchedAt: string | null;
  notice?: string;
  error?: string;
}

export interface SuiteModuleItem {
  slug: string;
  title: string;
  description: string;
  to: string;
  group: string;
  phaseTarget: string;
  inputsSummary: string[];
  outputsSummary: string[];
}

export interface PortfolioPreviewRow {
  id: string;
  schemeCode: string;
  schemeName: string;
  category: string;
  investedAmount: number;
  currentValue: number;
}

export type MfPlanType = 'Direct' | 'Regular' | 'Unknown';
export type MfOptionType = 'Growth' | 'IDCW' | 'Bonus' | 'Unknown';
export type MfAssetClass =
  | 'Equity'
  | 'Debt'
  | 'Hybrid'
  | 'Index & ETF'
  | 'Solution-Oriented'
  | 'Commodities'
  | 'Other';

export interface DirectoryScheme {
  schemeCode: string;
  schemeName: string;
  fullName: string;
  fundHouse: string;
  schemeType: string;
  schemeCategory: string;
  subCategory: string;
  assetClass: MfAssetClass;
  plan: MfPlanType;
  option: MfOptionType;
  isinGrowth: string | null;
  isinDivReinvestment: string | null;
  latestNav: number | null;
  latestNavDate: string | null; // ISO YYYY-MM-DD
  source: 'AMFI_OFFICIAL' | 'MFAPI';
}

export interface DirectoryFacets {
  fundHouses: string[];
  assetClasses: MfAssetClass[];
  categories: string[];
  subCategories: string[];
  plans: MfPlanType[];
  options: MfOptionType[];
}

export interface DirectoryQueryParams {
  q?: string;
  fundHouse?: string;
  assetClass?: string;
  category?: string;
  subCategory?: string;
  plan?: string;
  option?: string;
  sortBy?: 'schemeName' | 'fundHouse' | 'latestNav' | 'latestNavDate' | 'schemeCode';
  dir?: 'asc' | 'desc';
  page?: number;
  pageSize?: number;
}

export interface DirectoryResponse {
  items: DirectoryScheme[];
  total: number;
  page: number;
  pageSize: number;
  latestDate: string | null;
  fetchedAt: string;
  isStale: boolean;
  droppedRows: number;
  source: 'AMFI_OFFICIAL';
  facets: DirectoryFacets;
}

export interface SchemeSearchResponse {
  items: DirectoryScheme[];
  total: number;
  latestDate: string | null;
  fetchedAt: string;
  isStale: boolean;
  source: 'AMFI_OFFICIAL' | 'MFAPI';
  error?: string;
}

export interface NavPoint {
  date: string; // ISO YYYY-MM-DD
  nav: number;
}

export interface SchemeDetailMeta {
  fundHouse: string;
  schemeType: string;
  schemeCategory: string;
  schemeCode: string;
  schemeName: string;
  isinGrowth: string | null;
  isinDivReinvestment: string | null;
}

export interface SchemeDetailResponse {
  scheme: DirectoryScheme;
  meta: SchemeDetailMeta;
  points: NavPoint[];
  inceptionDate: string | null;
  latestDate: string | null;
  fetchedAt: string;
  isStale: boolean;
  droppedRows: number;
  source: string;
  relatedSchemes: DirectoryScheme[];
}

export interface SchemeLatestResponse {
  schemeCode: string;
  schemeName: string;
  fundHouse: string;
  schemeCategory: string;
  schemeType: string;
  isinGrowth: string | null;
  isinDivReinvestment: string | null;
  latestNav: number | null;
  latestNavDate: string | null;
  source: 'AMFI_OFFICIAL' | 'MFAPI';
  fetchedAt: string;
  isStale: boolean;
}

export interface SchemeMetricsSummary {
  schemeCode: string;
  inceptionDate: string | null;
  latestDate: string | null;
  trackRecordYears: number | null;
  return1YPct: number | null;
  cagr3YPct: number | null;
  cagr5YPct: number | null;
  cagr10YPct: number | null;
  volatilityPct: number | null;
  maxDrawdownPct: number | null;
  consistency3YPosPct: number | null;
  observationCount: number;
  status: 'ok' | 'unavailable';
}

export interface BatchMetricsResponse {
  metrics: Record<string, SchemeMetricsSummary>;
  fetchedAt: string;
}


