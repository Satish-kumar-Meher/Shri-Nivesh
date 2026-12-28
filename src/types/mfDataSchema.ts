/**
 * ShriNivesh — Normalised Mutual Fund Data & Holdings Schema (Phase 8)
 *
 * Canonical TypeScript interfaces shared across backend ingestion, validation,
 * caching, Fund Screener, Portfolio Overlap, Portfolio X-Ray, and Scheme Details.
 *
 * Design principles:
 * - Never fabricate missing fields to satisfy charts.
 * - Match schemes by AMFI schemeCode & ISIN; never rely on loose fuzzy names alone.
 * - Track source URL, reporting date, import timestamp, SHA-256 hash, and version history.
 */

export type DataSourceTier =
  | 'AMFI_OFFICIAL'
  | 'MFAPI'
  | 'AMC_DISCLOSURE'
  | 'CALCULATED'
  | 'RSS_NEWS'
  | 'API_NEWS'
  | 'USER_UPLOAD';

export type DataFreshnessStatus = 'fresh' | 'aging' | 'stale' | 'unknown';

export type ImportFormat = 'csv' | 'xlsx' | 'xls' | 'pdf-text';

export type ImportJobStatus =
  | 'completed'
  | 'completed_with_warnings'
  | 'dry_run_valid'
  | 'dry_run_failed'
  | 'rejected'
  | 'failed';

export type ValidationSeverity = 'error' | 'warning' | 'info';

export type HoldingInstrumentType =
  | 'Equity'
  | 'Debt'
  | 'Cash/TREPS'
  | 'REIT/InvIT'
  | 'Derivative'
  | 'Gold/Silver'
  | 'International Equity'
  | 'Other'
  | 'Unclassified';

export type MatchConfidence = 'isin' | 'exact_scheme_code' | 'exact_name' | 'unmatched';

// 1. FundHouse
export interface FundHouse {
  id: string; // canonical slug derived from AMFI AMC name
  name: string;
  shortName: string | null;
  officialWebsiteUrl: string | null;
  disclosurePageUrl: string | null;
  schemeCount: number;
  sourceId: string;
  lastUpdatedAt: string | null;
}

// 2. FundScheme
export interface FundScheme {
  schemeCode: string; // AMFI 4-8 digit numeric code (string-safe)
  isinGrowth: string | null;
  isinDivReinvestment: string | null;
  schemeName: string;
  fullName: string;
  fundHouseId: string;
  fundHouseName: string;
  schemeType: string;
  schemeCategory: string;
  subCategory: string;
  assetClass: string;
  plan: 'Direct' | 'Regular' | 'Unknown';
  option: 'Growth' | 'IDCW' | 'Bonus' | 'Unknown';
  benchmarkId: string | null;
  latestNav: number | null;
  latestNavDate: string | null; // ISO YYYY-MM-DD
  aumCrore: number | null; // null unless sourced from verified AMFI/AMC report
  expenseRatioPct: number | null; // null unless sourced from verified TER/factsheet
  sourceId: string;
  freshness: DataFreshnessStatus;
  missingFields: string[];
}

// 3. FundNAV
export interface FundNAV {
  schemeCode: string;
  navDate: string; // ISO YYYY-MM-DD
  navValue: number; // strictly positive finite number
  repurchasePrice: number | null;
  salePrice: number | null;
  sourceId: string;
  importedAt: string;
}

// 4. FundHolding
export interface FundHolding {
  id: string;
  disclosureId: string;
  schemeCode: string;
  securityName: string;
  normalizedSecurityKey: string; // ISIN if valid, otherwise exact cleaned name
  isin: string | null;
  matchConfidence: MatchConfidence;
  sector: string | null;
  industry: string | null;
  instrumentType: HoldingInstrumentType;
  creditRating: string | null;
  quantity: number | null;
  marketValueLakh: number | null; // standardized to ₹ Lakh when provided
  weightPct: number; // % of Net Assets (0–100)
  reportingDate: string; // ISO YYYY-MM-DD
  rowNumber: number;
  missingFields: string[];
}

// 5. FundSector
export interface FundSector {
  sector: string;
  weightPct: number;
  holdingCount: number;
  marketValueLakh: number | null;
  isClassified: boolean;
}

// 6. FundAssetAllocation
export interface FundAssetAllocation {
  assetClass: HoldingInstrumentType;
  weightPct: number;
  holdingCount: number;
  marketValueLakh: number | null;
}

// 7. PortfolioDisclosure
export interface PortfolioDisclosure {
  id: string;
  schemeCode: string;
  schemeName: string;
  amcName: string;
  reportingDate: string; // ISO YYYY-MM-DD (month-end)
  sourcePublicationDate: string | null; // ISO YYYY-MM-DD
  sourceUrl: string;
  sourceId: string;
  importJobId: string;
  importedAt: string; // ISO timestamp
  fileHashSha256: string;
  dataVersion: number;
  status: 'verified' | 'superseded' | 'rejected';
  supersededByVersion: number | null;
  correctionReason: string | null;
  totalDisclosedWeightPct: number;
  totalMarketValueLakh: number | null;
  holdingsCount: number;
  isinCoveragePct: number; // % of holdings rows with valid 12-char ISIN
  freshness: DataFreshnessStatus;
  missingFields: string[];
  holdings: FundHolding[];
  sectors: FundSector[];
  assetAllocation: FundAssetAllocation[];
  validationSummary: {
    errorCount: number;
    warningCount: number;
    infoCount: number;
  };
}

// 8. FundBenchmark
export interface FundBenchmark {
  id: string;
  name: string;
  variant: 'TRI' | 'PRI' | 'Proxy' | 'Unknown';
  provider: string; // e.g., NSE Indices, BSE Indices
  officialSourceUrl: string | null;
  isLicensedFeedAvailable: boolean;
  note: string;
}

// 9. FundRiskMetrics
export interface FundRiskMetrics {
  schemeCode: string;
  asOfDate: string; // ISO YYYY-MM-DD
  windowStartDate: string | null;
  observationCount: number;
  annualizedVolatilityPct: number | null;
  maxDrawdownPct: number | null;
  sharpeRatio: number | null;
  sortinoRatio: number | null;
  riskFreeRatePct: number | null;
  consistency3YPositivePct: number | null;
  sourceType: 'CALCULATED_FROM_NAV' | 'AMC_FACTSHEET';
  disclaimer: string;
}

// 10. DataSource
export interface DataSource {
  id: string;
  name: string;
  tier: DataSourceTier;
  baseUrl: string;
  verificationStatus: 'live_verified' | 'partial_portal' | 'optional_key' | 'regulatory_manual';
  refreshCadence: string;
  capabilities: string[];
  missingCapabilities: string[];
  termsAndRobotsNote: string;
  lastSyncedAt: string | null;
  latestDataDate: string | null;
  freshness: DataFreshnessStatus;
  recordCount: number | null;
  attributionText: string;
}

// 11. DataValidationIssue & DataImportJob
export interface DataValidationIssue {
  code:
    | 'DUPLICATE_RECORD'
    | 'MISSING_IDENTIFIER'
    | 'INVALID_ISIN'
    | 'INVALID_PERCENTAGE'
    | 'NEGATIVE_MARKET_VALUE'
    | 'INCONSISTENT_TOTAL'
    | 'MISSING_SOURCE_METADATA'
    | 'PDF_UNSTRUCTURED_WARNING'
    | 'PARSE_ERROR';
  severity: ValidationSeverity;
  rowNumber: number | null;
  field: string | null;
  message: string;
}

export interface DisclosureValidationReport {
  isValid: boolean; // false if any severity === 'error'
  totalRowsParsed: number;
  validRowsAccepted: number;
  droppedRows: number;
  totalWeightPct: number;
  totalMarketValueLakh: number | null;
  isinMatchedRows: number;
  duplicateRowCount: number;
  issues: DataValidationIssue[];
}

export interface DataImportJob {
  id: string;
  sourceId: string;
  schemeCode: string;
  schemeName: string;
  amcName: string;
  reportingDate: string | null;
  sourcePublicationDate: string | null;
  sourceUrl: string | null;
  format: ImportFormat;
  fileName: string;
  fileSizeBytes: number;
  fileHashSha256: string;
  dryRun: boolean;
  status: ImportJobStatus;
  dataVersion: number | null;
  correctionReason: string | null;
  startedAt: string;
  completedAt: string;
  rowsParsed: number;
  rowsAccepted: number;
  rowsDropped: number;
  errorCount: number;
  warningCount: number;
  issues: DataValidationIssue[];
}

/**
 * Pluggable data adapter contract reusable across AMFI, MFapi, CSV/XLSX/XLS,
 * and PDF-text ingestion pipelines.
 */
export interface DataAdapter<TInput, TOutput> {
  readonly sourceId: string;
  readonly name: string;
  readonly supportedFormats: string[];
  fetchOrParse(input: TInput): Promise<TOutput>;
  validate(output: TOutput): DisclosureValidationReport | { isValid: boolean; issues: DataValidationIssue[] };
}
