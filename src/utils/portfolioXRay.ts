import {
  calculateAbsoluteReturn,
  calculateCagr,
  calculateNavRiskMetrics,
  calculateXirr,
  diffDaysIso,
  findNavOnOrAfter,
  findNavOnOrBefore,
  type CashFlow,
  type NavDataPoint,
} from './mfReturns';
import { calculateRollingReturns, type RollingReturnsResult } from './researchMath';

export type AssetBucket = 'Equity' | 'Debt' | 'Hybrid' | 'Other' | 'Cash' | 'Unclassified';
export type MarketCapBucket = 'Large Cap' | 'Mid Cap' | 'Small Cap' | 'Unclassified';
export type MatchConfidence = 'isin' | 'name' | 'unmatched';

export interface PortfolioSchemeEntry {
  id: string;
  schemeCode: string; // AMFI code or custom identifier if unmatched
  schemeName: string;
  fundHouse: string;
  category: string; // SEBI/AMFI category string
  assetClass: AssetBucket;
  plan?: 'Direct' | 'Regular' | 'Unknown';
  units?: number | null;
  investedAmount: number;
  currentValue: number; // Derived from units * liveNav when units & liveNav exist, else manual
  manualNav?: number | null;
  purchaseDate?: string | null; // ISO YYYY-MM-DD (optional for XIRR)
  latestNavDate?: string | null; // ISO YYYY-MM-DD
}

export interface PortfolioCashFlowRow {
  id: string;
  schemeCode?: string;
  date: string; // ISO YYYY-MM-DD
  amount: number; // negative = outflow (investment), positive = inflow (redemption)
  note?: string;
}

export interface DisclosureHolding {
  company: string;
  isin?: string | null;
  sector: string;
  marketCap: MarketCapBucket;
  weightPct: number; // % of scheme AUM (0..100)
}

export interface SchemeDisclosure {
  schemeCode: string;
  schemeName: string;
  fileName: string;
  disclosureDate: string; // ISO YYYY-MM-DD or ''
  isIllustrative?: boolean;
  holdings: DisclosureHolding[];
  droppedRows?: number;
}

export interface AllocationSlice {
  label: string;
  amount: number;
  pct: number;
  count: number;
}

export interface ConsolidatedHolding {
  key: string;
  company: string;
  isin: string | null;
  sector: string;
  marketCap: MarketCapBucket;
  matchConfidence: MatchConfidence;
  portfolioWeightPct: number;
  exposureAmount: number;
  fundCount: number;
  schemeWeights: {
    schemeCode: string;
    schemeName: string;
    schemeWeightPct: number; // weight inside that scheme
    portfolioContributionPct: number; // weight in total portfolio
    contributionAmount: number;
    disclosureDate: string;
  }[];
  latestDisclosureDate: string;
  hasDuplicateConsolidated: boolean;
}

export interface SectorExposureRow {
  sector: string;
  portfolioWeightPct: number;
  exposureAmount: number;
  holdingCount: number;
  fundCount: number;
}

export interface OverlapPairSummary {
  codeA: string;
  nameA: string;
  codeB: string;
  nameB: string;
  overlapPct: number;
  commonCount: number;
  uniqueCountA: number;
  uniqueCountB: number;
  totalWeightA: number;
  totalWeightB: number;
  dateMismatch: boolean;
  dateA: string;
  dateB: string;
  commonHoldings: {
    key: string;
    company: string;
    isin: string | null;
    sector: string;
    weightA: number;
    weightB: number;
    overlapWeight: number;
    combinedExposure: number;
  }[];
  onlyAHoldings: { key: string; company: string; sector: string; weight: number }[];
  onlyBHoldings: { key: string; company: string; sector: string; weight: number }[];
}

export interface ConcentrationAnalysis {
  top5HoldingsPct: number;
  top10HoldingsPct: number;
  top5Holdings: ConsolidatedHolding[];
  top10Holdings: ConsolidatedHolding[];
  topSector: SectorExposureRow | null;
  topAmc: AllocationSlice | null;
  topScheme: { name: string; schemeCode: string; pct: number; amount: number } | null;
  holdingHhi: number; // 0..10000
  schemeHhi: number; // 0..10000
  holdingRiskLevel: 'Low' | 'Moderate' | 'High' | 'Unavailable';
  schemeRiskLevel: 'Low' | 'Moderate' | 'High' | 'Unavailable';
  warnings: string[];
}

export interface PortfolioOverviewMetrics {
  totalValue: number;
  totalInvested: number;
  unrealizedGain: number;
  absoluteReturnPct: number | null;
  xirrPct: number | null;
  xirrSource: 'cashflows' | 'purchaseDates' | 'unavailable';
  schemeCount: number;
  amcCount: number;
  assetAllocation: AllocationSlice[];
  equityCategories: AllocationSlice[];
  allCategories: AllocationSlice[];
  amcAllocation: AllocationSlice[];
  schemeWeights: {
    scheme: PortfolioSchemeEntry;
    weightPct: number;
    gain: number;
    gainPct: number | null;
  }[];
  disclosureCoveragePct: number; // % of total portfolio value with holdings disclosures
  coveredSchemeCount: number;
  hasIllustrativeDisclosures: boolean;
  disclosureDateWarnings: string[];
}

export interface ConsolidatedXRayResult {
  holdings: ConsolidatedHolding[];
  sectors: SectorExposureRow[];
  marketCapExposure: AllocationSlice[];
  coveredValue: number;
  uncoveredValue: number;
  totalPortfolioValue: number;
  coveragePct: number;
  unmatchedHoldingCount: number;
  duplicateRowsMerged: number;
  concentration: ConcentrationAnalysis;
  overlapMatrix: {
    codes: string[];
    names: Record<string, string>;
    matrix: Record<string, Record<string, number>>;
    pairs: OverlapPairSummary[];
  };
}

export interface PortfolioRiskSeriesPoint {
  date: string;
  portfolioIndex: number; // rebased to 100 on commonStartDate
  drawdownPct: number;
}

export interface CorrelationMatrix {
  codes: string[];
  labels: Record<string, string>;
  values: Record<string, Record<string, number | null>>;
}

export interface PortfolioRiskAnalytics {
  commonStartDate: string;
  commonEndDate: string;
  observationDays: number;
  annualizedReturnPct: number | null;
  annualizedVolatilityPct: number | null;
  dailyStdDevPct: number | null;
  maxDrawdownPct: number | null;
  maxDrawdownPeakDate: string | null;
  maxDrawdownTroughDate: string | null;
  recoveredDate: string | null;
  sharpeRatio: number | null;
  riskFreeRatePct: number;
  series: PortfolioRiskSeriesPoint[];
  schemeContributions: {
    schemeCode: string;
    label: string;
    weightPct: number;
    inceptionDate: string;
    latestDate: string;
    cagrPct: number | null;
    volatilityPct: number | null;
    maxDrawdownPct: number | null;
  }[];
  correlation: CorrelationMatrix;
  rolling1Y: RollingReturnsResult | null;
  rolling3Y: RollingReturnsResult | null;
  rolling5Y: RollingReturnsResult | null;
  skippedSchemes: string[];
  limitations: string[];
}

export interface SpreadsheetRowError {
  rowNumber: number; // 1-based data row (excluding header)
  field: string;
  message: string;
  rawValue?: string;
}

export interface PortfolioColumnMapping {
  schemeName: string;
  schemeCode: string;
  fundHouse: string;
  category: string;
  assetClass: string;
  units: string;
  investedAmount: string;
  currentValue: string;
  purchaseDate: string;
}

export interface DisclosureColumnMapping {
  company: string;
  isin: string;
  sector: string;
  marketCap: string;
  weightPct: string;
}

export interface ParsedImportPreview<T> {
  validRows: T[];
  errors: SpreadsheetRowError[];
  totalRows: number;
  warnings: string[];
}

const MONTH_MAP: Record<string, string> = {
  jan: '01',
  feb: '02',
  mar: '03',
  apr: '04',
  may: '05',
  jun: '06',
  jul: '07',
  aug: '08',
  sep: '09',
  oct: '10',
  nov: '11',
  dec: '12',
};

export function normalizeIsin(raw: unknown): string | null {
  const cleaned = String(raw ?? '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '');
  if (/^[A-Z]{2}[A-Z0-9]{9}\d$/.test(cleaned)) return cleaned;
  return null;
}

export function normalizeCompanyKey(raw: string): string {
  return String(raw ?? '')
    .toLowerCase()
    .replace(/\b(limited|ltd|incorporated|inc|corp|corporation|india|plc|private|pvt|the|and)\b/g, ' ')
    .replace(/&/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

export function normalizeAssetClass(rawCategory: string, rawAssetClass?: string): AssetBucket {
  const combined = `${rawAssetClass ?? ''} ${rawCategory ?? ''}`.toLowerCase();
  if (/\bcash\b|\btreasury\b|\bt-bill\b|\btreps\b|\brepo\b|\bmoney market\b/.test(combined)) {
    return 'Cash';
  }
  if (/\bliquid\b|\bovernight\b|\bdebt\b|\bgilt\b|\bbond\b|\bduration\b|\bcredit\b|\bfixed income\b|\bcorporate\b|\bbanking & psu\b|\bfloater\b/.test(combined)) {
    return 'Debt';
  }
  if (/\bhybrid\b|\bbalanced\b|\baggressive\b|\bconservative\b|\barbitrage\b|\bmulti asset\b|\bdynamic asset\b/.test(combined)) {
    return 'Hybrid';
  }
  if (/\bequity\b|\bflexi cap\b|\blarge cap\b|\bmid cap\b|\bsmall cap\b|\bmulti cap\b|\belss\b|\bfocused\b|\bvalue\b|\bcontra\b|\bsectoral\b|\bthematic\b|\bnifty\b|\bsensex\b|\bindex\b/.test(combined)) {
    return 'Equity';
  }
  if (/\bgold\b|\bsilver\b|\bcommodity\b|\binternational\b|\bfof\b|\bfund of funds\b|\bsolution\b|\bretirement\b|\bchildren\b/.test(combined)) {
    return 'Other';
  }
  return 'Unclassified';
}

export function normalizeMarketCap(raw: unknown): MarketCapBucket {
  const text = String(raw ?? '').trim().toLowerCase();
  if (!text) return 'Unclassified';
  if (/\blarge\b/.test(text)) return 'Large Cap';
  if (/\bmid\b/.test(text)) return 'Mid Cap';
  if (/\bsmall\b/.test(text)) return 'Small Cap';
  return 'Unclassified';
}

export function parseFlexibleNumber(raw: unknown): number | null {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : null;
  }
  const text = String(raw ?? '')
    .trim()
    .replace(/[₹$,%\s,]/g, '');
  if (!text || text === '-' || text.toLowerCase() === 'n.a.' || text.toLowerCase() === 'na') {
    return null;
  }
  const parsed = Number(text);
  return Number.isFinite(parsed) ? parsed : null;
}

export function parseFlexibleDate(raw: unknown): string | null {
  if (typeof raw === 'number' && raw > 20000 && raw < 80000) {
    // Excel serial date (days since 1899-12-30)
    const utcMs = Date.UTC(1899, 11, 30) + Math.round(raw) * 86_400_000;
    const d = new Date(utcMs);
    if (!Number.isNaN(d.getTime())) {
      return d.toISOString().slice(0, 10);
    }
  }
  const text = String(raw ?? '').trim();
  if (!text) return null;
  const iso = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (iso) {
    const [, y, m, d] = iso;
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }
  const dmy = text.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmy) {
    const [, d, m, y] = dmy;
    const mm = Number(m);
    const dd = Number(d);
    if (mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31) {
      return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
    }
  }
  const dMonY = text.match(/^(\d{1,2})[\s/-]([A-Za-z]{3,})[\s/-](\d{2,4})$/);
  if (dMonY) {
    const [, d, mon, yr] = dMonY;
    const mm = MONTH_MAP[mon.slice(0, 3).toLowerCase()];
    if (mm) {
      const fullYear = yr.length === 2 ? `20${yr}` : yr;
      return `${fullYear}-${mm}-${d.padStart(2, '0')}`;
    }
  }
  return null;
}

export function autoDetectPortfolioMapping(headers: string[]): PortfolioColumnMapping {
  const find = (patterns: RegExp[]): string => {
    for (const pat of patterns) {
      const match = headers.find((h) => pat.test(h.trim().toLowerCase()));
      if (match) return match;
    }
    return '';
  };

  return {
    schemeName: find([/^scheme\s*name$/, /scheme|fund\s*name|name/]),
    schemeCode: find([/amfi|scheme\s*code|code/]),
    fundHouse: find([/amc|fund\s*house|issuer/]),
    category: find([/category|sub.?category|type/]),
    assetClass: find([/asset\s*class|asset/]),
    units: find([/units?|qty|quantity/]),
    investedAmount: find([/invested|cost|purchase\s*amount|amount\s*invested/]),
    currentValue: find([/current\s*value|market\s*value|valuation|^value$/]),
    purchaseDate: find([/purchase\s*date|buy\s*date|date|allotment/]),
  };
}

export function autoDetectDisclosureMapping(headers: string[]): DisclosureColumnMapping {
  const find = (patterns: RegExp[]): string => {
    for (const pat of patterns) {
      const match = headers.find((h) => pat.test(h.trim().toLowerCase()));
      if (match) return match;
    }
    return '';
  };

  return {
    company: find([/company|instrument|security|issuer|stock|name/]),
    isin: find([/isin/]),
    sector: find([/sector|industry/]),
    marketCap: find([/market\s*cap|cap\s*bucket|cap\b/]),
    weightPct: find([/weight|%\s*to\s*nav|allocation|nav\s*%|holding\s*%/]),
  };
}

export function validateAndMapPortfolioRows(
  rawRows: Record<string, unknown>[],
  mapping: PortfolioColumnMapping
): ParsedImportPreview<PortfolioSchemeEntry> {
  const errors: SpreadsheetRowError[] = [];
  const validRows: PortfolioSchemeEntry[] = [];
  const warnings: string[] = [];

  if (!mapping.schemeName) {
    errors.push({
      rowNumber: 0,
      field: 'schemeName',
      message: 'Map a Scheme Name column before importing.',
    });
    return { validRows, errors, totalRows: rawRows.length, warnings };
  }
  if (!mapping.currentValue && !mapping.investedAmount) {
    errors.push({
      rowNumber: 0,
      field: 'currentValue',
      message: 'Map at least one of Current Value or Invested Amount.',
    });
    return { validRows, errors, totalRows: rawRows.length, warnings };
  }

  rawRows.forEach((row, index) => {
    const rowNumber = index + 1;
    const rawName = String(row[mapping.schemeName] ?? '').trim();
    if (!rawName || /^total$/i.test(rawName) || /^grand total/i.test(rawName)) {
      if (rawName) warnings.push(`Row ${rowNumber}: skipped summary row "${rawName}".`);
      return;
    }

    const rawCode = mapping.schemeCode ? String(row[mapping.schemeCode] ?? '').trim() : '';
    const rawAmc = mapping.fundHouse ? String(row[mapping.fundHouse] ?? '').trim() : '';
    const rawCategory = mapping.category ? String(row[mapping.category] ?? '').trim() : '';
    const rawAsset = mapping.assetClass ? String(row[mapping.assetClass] ?? '').trim() : '';

    const units = mapping.units ? parseFlexibleNumber(row[mapping.units]) : null;
    if (mapping.units && row[mapping.units] !== undefined && String(row[mapping.units]).trim() !== '' && units === null) {
      errors.push({
        rowNumber,
        field: 'units',
        message: 'Invalid numeric units value.',
        rawValue: String(row[mapping.units]),
      });
      return;
    }
    if (units !== null && units < 0) {
      errors.push({
        rowNumber,
        field: 'units',
        message: 'Units cannot be negative.',
        rawValue: String(units),
      });
      return;
    }

    const investedRaw = mapping.investedAmount ? row[mapping.investedAmount] : undefined;
    const currentRaw = mapping.currentValue ? row[mapping.currentValue] : undefined;
    const parsedInvested = mapping.investedAmount ? parseFlexibleNumber(investedRaw) : null;
    const parsedCurrent = mapping.currentValue ? parseFlexibleNumber(currentRaw) : null;

    if (
      mapping.investedAmount &&
      investedRaw !== undefined &&
      String(investedRaw).trim() !== '' &&
      parsedInvested === null
    ) {
      errors.push({
        rowNumber,
        field: 'investedAmount',
        message: 'Invalid numeric invested amount.',
        rawValue: String(investedRaw),
      });
      return;
    }
    if (
      mapping.currentValue &&
      currentRaw !== undefined &&
      String(currentRaw).trim() !== '' &&
      parsedCurrent === null
    ) {
      errors.push({
        rowNumber,
        field: 'currentValue',
        message: 'Invalid numeric current value.',
        rawValue: String(currentRaw),
      });
      return;
    }

    const currentValue = parsedCurrent ?? parsedInvested ?? 0;
    const investedAmount = parsedInvested ?? parsedCurrent ?? 0;
    if (currentValue <= 0 && investedAmount <= 0) {
      errors.push({
        rowNumber,
        field: 'currentValue',
        message: 'Provide a positive current value or invested amount.',
      });
      return;
    }
    if (currentValue < 0 || investedAmount < 0) {
      errors.push({
        rowNumber,
        field: 'amount',
        message: 'Amounts cannot be negative.',
      });
      return;
    }

    let purchaseDate: string | null = null;
    if (mapping.purchaseDate && row[mapping.purchaseDate] !== undefined && String(row[mapping.purchaseDate]).trim() !== '') {
      purchaseDate = parseFlexibleDate(row[mapping.purchaseDate]);
      if (!purchaseDate) {
        warnings.push(`Row ${rowNumber}: unrecognized date "${String(row[mapping.purchaseDate])}" ignored.`);
      }
    }

    const schemeCode = /^\d{4,8}$/.test(rawCode) ? rawCode : `custom-${normalizeCompanyKey(rawName) || rowNumber}`;
    const assetClass = normalizeAssetClass(rawCategory, rawAsset);

    validRows.push({
      id: `imp-${Date.now()}-${rowNumber}`,
      schemeCode,
      schemeName: rawName,
      fundHouse: rawAmc || 'Unspecified AMC',
      category: rawCategory || 'Uncategorized',
      assetClass,
      plan: /direct/i.test(rawName) ? 'Direct' : /regular/i.test(rawName) ? 'Regular' : 'Unknown',
      units,
      investedAmount,
      currentValue,
      purchaseDate,
    });
  });

  return { validRows, errors, totalRows: rawRows.length, warnings };
}

export function validateAndMapDisclosureRows(
  rawRows: Record<string, unknown>[],
  mapping: DisclosureColumnMapping
): ParsedImportPreview<DisclosureHolding> {
  const errors: SpreadsheetRowError[] = [];
  const validRows: DisclosureHolding[] = [];
  const warnings: string[] = [];

  if (!mapping.company || !mapping.weightPct) {
    errors.push({
      rowNumber: 0,
      field: !mapping.company ? 'company' : 'weightPct',
      message: 'Map both Company Name and Weight % columns.',
    });
    return { validRows, errors, totalRows: rawRows.length, warnings };
  }

  rawRows.forEach((row, index) => {
    const rowNumber = index + 1;
    const company = String(row[mapping.company] ?? '').trim();
    if (!company || /^(total|sub\s*total|grand\s*total|net\s*receivables|net\s*current\s*assets)/i.test(company)) {
      if (company) warnings.push(`Row ${rowNumber}: skipped summary/accounting line "${company}".`);
      return;
    }

    const weight = parseFlexibleNumber(row[mapping.weightPct]);
    if (weight === null || weight <= 0) {
      errors.push({
        rowNumber,
        field: 'weightPct',
        message: 'Weight % must be a positive number.',
        rawValue: String(row[mapping.weightPct] ?? ''),
      });
      return;
    }
    if (weight > 100) {
      errors.push({
        rowNumber,
        field: 'weightPct',
        message: 'Weight % cannot exceed 100%.',
        rawValue: String(weight),
      });
      return;
    }

    const rawIsin = mapping.isin ? String(row[mapping.isin] ?? '').trim() : '';
    const isin = rawIsin ? normalizeIsin(rawIsin) : null;
    if (rawIsin && !isin) {
      warnings.push(`Row ${rowNumber}: malformed ISIN "${rawIsin}" ignored; matching will use company name.`);
    }

    const sector = (mapping.sector ? String(row[mapping.sector] ?? '').trim() : '') || 'Unclassified';
    const marketCap = mapping.marketCap ? normalizeMarketCap(row[mapping.marketCap]) : 'Unclassified';

    validRows.push({ company, isin, sector, marketCap, weightPct: weight });
  });

  const totalWt = validRows.reduce((s, h) => s + h.weightPct, 0);
  if (totalWt > 102) {
    warnings.push(`Disclosure weights sum to ${totalWt.toFixed(1)}% (>100%). Check for duplicate total rows.`);
  } else if (totalWt > 0 && totalWt < 70) {
    warnings.push(`Disclosure weights sum to ${totalWt.toFixed(1)}%. Unreported portion remains unallocated in X-Ray.`);
  }

  return { validRows, errors, totalRows: rawRows.length, warnings };
}

function buildAllocationSlices(
  groups: Map<string, { amount: number; count: number }>,
  total: number
): AllocationSlice[] {
  return Array.from(groups.entries())
    .map(([label, { amount, count }]) => ({
      label,
      amount,
      pct: total > 0 ? (amount / total) * 100 : 0,
      count,
    }))
    .sort((a, b) => b.amount - a.amount);
}

export function analyzePortfolioOverview(
  schemes: PortfolioSchemeEntry[],
  cashFlows: PortfolioCashFlowRow[],
  disclosures: Record<string, SchemeDisclosure>,
  valuationDateIso = new Date().toISOString().slice(0, 10)
): PortfolioOverviewMetrics {
  const totalValue = schemes.reduce((s, r) => s + Math.max(0, r.currentValue), 0);
  const totalInvested = schemes.reduce((s, r) => s + Math.max(0, r.investedAmount), 0);
  const unrealizedGain = totalValue - totalInvested;
  const absoluteReturnPct = totalInvested > 0 ? ((totalValue - totalInvested) / totalInvested) * 100 : null;

  // XIRR calculation: prefer explicit cash flows; fall back to scheme purchase dates
  let xirrPct: number | null = null;
  let xirrSource: 'cashflows' | 'purchaseDates' | 'unavailable' = 'unavailable';

  if (cashFlows.length > 0 && totalValue > 0) {
    const flows: CashFlow[] = cashFlows
      .filter((cf) => cf.date && Number.isFinite(cf.amount) && cf.amount !== 0)
      .map((cf) => ({ date: cf.date, amount: cf.amount }));
    if (flows.some((f) => f.amount < 0)) {
      const latestCfDate = flows.reduce((a, b) => (a > b.date ? a : b.date), valuationDateIso);
      flows.push({ date: latestCfDate, amount: totalValue });
      xirrPct = calculateXirr(flows);
      if (xirrPct !== null) xirrSource = 'cashflows';
    }
  }

  if (xirrPct === null && totalValue > 0) {
    const dated = schemes.filter((s) => s.purchaseDate && s.investedAmount > 0);
    if (dated.length === schemes.length && dated.length > 0) {
      const flows: CashFlow[] = dated.map((s) => ({
        date: s.purchaseDate!,
        amount: -Math.abs(s.investedAmount),
      }));
      const endDate = schemes
        .map((s) => s.latestNavDate ?? valuationDateIso)
        .reduce((a, b) => (a > b ? a : b), valuationDateIso);
      flows.push({ date: endDate, amount: totalValue });
      xirrPct = calculateXirr(flows);
      if (xirrPct !== null) xirrSource = 'purchaseDates';
    }
  }

  const assetMap = new Map<string, { amount: number; count: number }>();
  const eqCatMap = new Map<string, { amount: number; count: number }>();
  const allCatMap = new Map<string, { amount: number; count: number }>();
  const amcMap = new Map<string, { amount: number; count: number }>();

  const disclosureDates = new Set<string>();
  let coveredValue = 0;
  let coveredSchemeCount = 0;
  let hasIllustrativeDisclosures = false;

  for (const s of schemes) {
    const val = Math.max(0, s.currentValue);
    const assetBucket: AssetBucket = s.assetClass || 'Unclassified';
    const prevAsset = assetMap.get(assetBucket) ?? { amount: 0, count: 0 };
    assetMap.set(assetBucket, { amount: prevAsset.amount + val, count: prevAsset.count + 1 });

    const cat = s.category || 'Uncategorized';
    const prevCat = allCatMap.get(cat) ?? { amount: 0, count: 0 };
    allCatMap.set(cat, { amount: prevCat.amount + val, count: prevCat.count + 1 });

    if (assetBucket === 'Equity') {
      const prevEq = eqCatMap.get(cat) ?? { amount: 0, count: 0 };
      eqCatMap.set(cat, { amount: prevEq.amount + val, count: prevEq.count + 1 });
    }

    const amc = s.fundHouse || 'Unspecified AMC';
    const prevAmc = amcMap.get(amc) ?? { amount: 0, count: 0 };
    amcMap.set(amc, { amount: prevAmc.amount + val, count: prevAmc.count + 1 });

    const disc = disclosures[s.schemeCode];
    if (disc && disc.holdings.length > 0) {
      coveredValue += val;
      coveredSchemeCount += 1;
      if (disc.disclosureDate) disclosureDates.add(disc.disclosureDate);
      if (disc.isIllustrative) hasIllustrativeDisclosures = true;
    }
  }

  const eqTotal = Array.from(eqCatMap.values()).reduce((s, r) => s + r.amount, 0);
  const disclosureDateWarnings: string[] = [];
  if (disclosureDates.size > 1) {
    disclosureDateWarnings.push(
      `Disclosures span multiple dates (${Array.from(disclosureDates).sort().join(', ')}). Holdings overlap may reflect month-end timing differences.`
    );
  }
  if (coveredSchemeCount > 0 && coveredSchemeCount < schemes.length) {
    disclosureDateWarnings.push(
      `${schemes.length - coveredSchemeCount} of ${schemes.length} schemes do not have an uploaded portfolio disclosure. Holdings, sector, and market-cap figures cover ${((coveredValue / (totalValue || 1)) * 100).toFixed(1)}% of portfolio value.`
    );
  }

  return {
    totalValue,
    totalInvested,
    unrealizedGain,
    absoluteReturnPct,
    xirrPct,
    xirrSource,
    schemeCount: schemes.length,
    amcCount: amcMap.size,
    assetAllocation: buildAllocationSlices(assetMap, totalValue),
    equityCategories: buildAllocationSlices(eqCatMap, eqTotal),
    allCategories: buildAllocationSlices(allCatMap, totalValue),
    amcAllocation: buildAllocationSlices(amcMap, totalValue),
    schemeWeights: schemes
      .map((scheme) => ({
        scheme,
        weightPct: totalValue > 0 ? (scheme.currentValue / totalValue) * 100 : 0,
        gain: scheme.currentValue - scheme.investedAmount,
        gainPct:
          scheme.investedAmount > 0
            ? ((scheme.currentValue - scheme.investedAmount) / scheme.investedAmount) * 100
            : null,
      }))
      .sort((a, b) => b.scheme.currentValue - a.scheme.currentValue),
    disclosureCoveragePct: totalValue > 0 ? (coveredValue / totalValue) * 100 : 0,
    coveredSchemeCount,
    hasIllustrativeDisclosures,
    disclosureDateWarnings,
  };
}

function resolveHoldingKey(holding: DisclosureHolding): {
  key: string;
  confidence: MatchConfidence;
  isin: string | null;
} {
  const validIsin = holding.isin ? normalizeIsin(holding.isin) : null;
  if (validIsin) {
    return { key: `isin:${validIsin}`, confidence: 'isin', isin: validIsin };
  }
  const nameKey = normalizeCompanyKey(holding.company);
  if (nameKey) {
    return { key: `name:${nameKey}`, confidence: 'name', isin: null };
  }
  return {
    key: `raw:${holding.company.trim().toLowerCase()}`,
    confidence: 'unmatched',
    isin: null,
  };
}

/**
 * Deduplicates rows within a single scheme disclosure by ISIN (primary) or normalized company name.
 */
function deduplicateSchemeHoldings(holdings: DisclosureHolding[]): {
  deduped: (DisclosureHolding & { key: string; confidence: MatchConfidence })[];
  mergedCount: number;
} {
  const map = new Map<string, DisclosureHolding & { key: string; confidence: MatchConfidence }>();
  let mergedCount = 0;

  for (const h of holdings) {
    const { key, confidence, isin } = resolveHoldingKey(h);
    const existing = map.get(key);
    if (existing) {
      mergedCount += 1;
      existing.weightPct += h.weightPct;
      if (existing.sector === 'Unclassified' && h.sector && h.sector !== 'Unclassified') {
        existing.sector = h.sector;
      }
      if (existing.marketCap === 'Unclassified' && h.marketCap !== 'Unclassified') {
        existing.marketCap = h.marketCap;
      }
      if (!existing.isin && isin) {
        existing.isin = isin;
        existing.confidence = 'isin';
      }
    } else {
      map.set(key, {
        ...h,
        isin,
        sector: h.sector || 'Unclassified',
        marketCap: h.marketCap || 'Unclassified',
        key,
        confidence,
      });
    }
  }

  return { deduped: Array.from(map.values()), mergedCount };
}

function classifyHhi(hhi: number, count: number): 'Low' | 'Moderate' | 'High' | 'Unavailable' {
  if (count === 0) return 'Unavailable';
  if (hhi >= 2500) return 'High';
  if (hhi >= 1500) return 'Moderate';
  return 'Low';
}

export function consolidatePortfolioHoldings(
  schemes: PortfolioSchemeEntry[],
  disclosures: Record<string, SchemeDisclosure>
): ConsolidatedXRayResult {
  const totalPortfolioValue = schemes.reduce((s, r) => s + Math.max(0, r.currentValue), 0);
  const consolidatedMap = new Map<string, ConsolidatedHolding>();
  const dedupedByScheme = new Map<
    string,
    { scheme: PortfolioSchemeEntry; disclosure: SchemeDisclosure; holdings: (DisclosureHolding & { key: string; confidence: MatchConfidence })[] }
  >();

  let coveredValue = 0;
  let duplicateRowsMerged = 0;

  for (const scheme of schemes) {
    const disclosure = disclosures[scheme.schemeCode];
    if (!disclosure || disclosure.holdings.length === 0) continue;

    coveredValue += Math.max(0, scheme.currentValue);
    const { deduped, mergedCount } = deduplicateSchemeHoldings(disclosure.holdings);
    duplicateRowsMerged += mergedCount;
    dedupedByScheme.set(scheme.schemeCode, { scheme, disclosure, holdings: deduped });

    const schemePortfolioShare =
      totalPortfolioValue > 0 ? Math.max(0, scheme.currentValue) / totalPortfolioValue : 0;

    for (const h of deduped) {
      const contributionPct = schemePortfolioShare * h.weightPct;
      const contributionAmount = (Math.max(0, scheme.currentValue) * h.weightPct) / 100;

      const existing = consolidatedMap.get(h.key);
      if (existing) {
        existing.portfolioWeightPct += contributionPct;
        existing.exposureAmount += contributionAmount;
        existing.fundCount += 1;
        existing.hasDuplicateConsolidated = existing.hasDuplicateConsolidated || mergedCount > 0;
        if (existing.sector === 'Unclassified' && h.sector !== 'Unclassified') {
          existing.sector = h.sector;
        }
        if (existing.marketCap === 'Unclassified' && h.marketCap !== 'Unclassified') {
          existing.marketCap = h.marketCap;
        }
        if (!existing.isin && h.isin) {
          existing.isin = h.isin;
          existing.matchConfidence = 'isin';
        }
        if (disclosure.disclosureDate && disclosure.disclosureDate > existing.latestDisclosureDate) {
          existing.latestDisclosureDate = disclosure.disclosureDate;
        }
        existing.schemeWeights.push({
          schemeCode: scheme.schemeCode,
          schemeName: scheme.schemeName,
          schemeWeightPct: h.weightPct,
          portfolioContributionPct: contributionPct,
          contributionAmount,
          disclosureDate: disclosure.disclosureDate,
        });
      } else {
        consolidatedMap.set(h.key, {
          key: h.key,
          company: h.company,
          isin: h.isin ?? null,
          sector: h.sector || 'Unclassified',
          marketCap: h.marketCap || 'Unclassified',
          matchConfidence: h.confidence,
          portfolioWeightPct: contributionPct,
          exposureAmount: contributionAmount,
          fundCount: 1,
          schemeWeights: [
            {
              schemeCode: scheme.schemeCode,
              schemeName: scheme.schemeName,
              schemeWeightPct: h.weightPct,
              portfolioContributionPct: contributionPct,
              contributionAmount,
              disclosureDate: disclosure.disclosureDate,
            },
          ],
          latestDisclosureDate: disclosure.disclosureDate,
          hasDuplicateConsolidated: mergedCount > 0,
        });
      }
    }
  }

  const holdings = Array.from(consolidatedMap.values()).sort(
    (a, b) => b.portfolioWeightPct - a.portfolioWeightPct
  );

  // Sector exposure (strictly from uploaded actual holdings)
  const sectorMap = new Map<string, { weight: number; amount: number; count: number; funds: Set<string> }>();
  const capMap = new Map<string, { amount: number; count: number }>();
  let unmatchedHoldingCount = 0;

  for (const h of holdings) {
    if (h.matchConfidence === 'unmatched' || (h.isin === null && h.matchConfidence === 'name')) {
      if (h.matchConfidence === 'unmatched') unmatchedHoldingCount += 1;
    }
    const prevSec = sectorMap.get(h.sector) ?? { weight: 0, amount: 0, count: 0, funds: new Set<string>() };
    prevSec.weight += h.portfolioWeightPct;
    prevSec.amount += h.exposureAmount;
    prevSec.count += 1;
    h.schemeWeights.forEach((sw) => prevSec.funds.add(sw.schemeCode));
    sectorMap.set(h.sector, prevSec);

    const prevCap = capMap.get(h.marketCap) ?? { amount: 0, count: 0 };
    capMap.set(h.marketCap, { amount: prevCap.amount + h.exposureAmount, count: prevCap.count + 1 });
  }

  const sectors: SectorExposureRow[] = Array.from(sectorMap.entries())
    .map(([sector, v]) => ({
      sector,
      portfolioWeightPct: v.weight,
      exposureAmount: v.amount,
      holdingCount: v.count,
      fundCount: v.funds.size,
    }))
    .sort((a, b) => b.portfolioWeightPct - a.portfolioWeightPct);

  const capTotal = Array.from(capMap.values()).reduce((s, r) => s + r.amount, 0);
  const marketCapOrder: MarketCapBucket[] = ['Large Cap', 'Mid Cap', 'Small Cap', 'Unclassified'];
  const marketCapExposure: AllocationSlice[] = marketCapOrder
    .filter((bucket) => capMap.has(bucket))
    .map((bucket) => {
      const entry = capMap.get(bucket)!;
      return {
        label: bucket,
        amount: entry.amount,
        pct: capTotal > 0 ? (entry.amount / capTotal) * 100 : 0,
        count: entry.count,
      };
    });

  // AMC exposure for concentration
  const amcMap = new Map<string, { amount: number; count: number }>();
  for (const s of schemes) {
    const prev = amcMap.get(s.fundHouse || 'Unspecified AMC') ?? { amount: 0, count: 0 };
    amcMap.set(s.fundHouse || 'Unspecified AMC', {
      amount: prev.amount + Math.max(0, s.currentValue),
      count: prev.count + 1,
    });
  }
  const topAmc = buildAllocationSlices(amcMap, totalPortfolioValue)[0] ?? null;

  const sortedSchemes = [...schemes].sort((a, b) => b.currentValue - a.currentValue);
  const topScheme =
    sortedSchemes[0] && totalPortfolioValue > 0
      ? {
          name: sortedSchemes[0].schemeName,
          schemeCode: sortedSchemes[0].schemeCode,
          pct: (sortedSchemes[0].currentValue / totalPortfolioValue) * 100,
          amount: sortedSchemes[0].currentValue,
        }
      : null;

  // Concentration & HHI
  const top5Holdings = holdings.slice(0, 5);
  const top10Holdings = holdings.slice(0, 10);
  const top5HoldingsPct = top5Holdings.reduce((s, h) => s + h.portfolioWeightPct, 0);
  const top10HoldingsPct = top10Holdings.reduce((s, h) => s + h.portfolioWeightPct, 0);

  const holdingHhi = holdings.reduce((s, h) => s + h.portfolioWeightPct * h.portfolioWeightPct, 0);
  const schemeHhi =
    totalPortfolioValue > 0
      ? schemes.reduce((s, sc) => {
          const w = (Math.max(0, sc.currentValue) / totalPortfolioValue) * 100;
          return s + w * w;
        }, 0)
      : 0;

  const warnings: string[] = [];
  if (top5HoldingsPct >= 35) {
    warnings.push(`Top 5 stocks account for ${top5HoldingsPct.toFixed(1)}% of total portfolio value (elevated single-stock concentration).`);
  }
  if (sectors[0] && sectors[0].portfolioWeightPct >= 30) {
    warnings.push(`${sectors[0].sector} accounts for ${sectors[0].portfolioWeightPct.toFixed(1)}% of portfolio exposure.`);
  }
  if (topAmc && topAmc.pct >= 45 && schemes.length > 1) {
    warnings.push(`${topAmc.label} represents ${topAmc.pct.toFixed(1)}% of portfolio value across your schemes.`);
  }
  if (topScheme && topScheme.pct >= 40 && schemes.length > 1) {
    warnings.push(`${topScheme.name} holds ${topScheme.pct.toFixed(1)}% of your portfolio.`);
  }

  // Overlap matrix across all schemes with disclosures
  const codes = Array.from(dedupedByScheme.keys());
  const names: Record<string, string> = {};
  const matrix: Record<string, Record<string, number>> = {};
  const pairs: OverlapPairSummary[] = [];

  for (const code of codes) {
    names[code] = dedupedByScheme.get(code)!.scheme.schemeName;
    matrix[code] = {};
    matrix[code][code] = 100;
  }

  for (let i = 0; i < codes.length; i += 1) {
    for (let j = i + 1; j < codes.length; j += 1) {
      const entryA = dedupedByScheme.get(codes[i])!;
      const entryB = dedupedByScheme.get(codes[j])!;
      const mapA = new Map(entryA.holdings.map((h) => [h.key, h]));
      const mapB = new Map(entryB.holdings.map((h) => [h.key, h]));
      const allKeys = Array.from(new Set([...mapA.keys(), ...mapB.keys()]));

      let overlapPct = 0;
      const commonHoldings: OverlapPairSummary['commonHoldings'] = [];
      const onlyAHoldings: OverlapPairSummary['onlyAHoldings'] = [];
      const onlyBHoldings: OverlapPairSummary['onlyBHoldings'] = [];

      for (const k of allKeys) {
        const a = mapA.get(k);
        const b = mapB.get(k);
        if (a && b) {
          const ov = Math.min(a.weightPct, b.weightPct);
          overlapPct += ov;
          commonHoldings.push({
            key: k,
            company: a.company,
            isin: a.isin ?? b.isin ?? null,
            sector: a.sector !== 'Unclassified' ? a.sector : b.sector,
            weightA: a.weightPct,
            weightB: b.weightPct,
            overlapWeight: ov,
            combinedExposure: a.weightPct + b.weightPct,
          });
        } else if (a) {
          onlyAHoldings.push({ key: k, company: a.company, sector: a.sector, weight: a.weightPct });
        } else if (b) {
          onlyBHoldings.push({ key: k, company: b.company, sector: b.sector, weight: b.weightPct });
        }
      }

      commonHoldings.sort((x, y) => y.overlapWeight - x.overlapWeight);
      onlyAHoldings.sort((x, y) => y.weight - x.weight);
      onlyBHoldings.sort((x, y) => y.weight - x.weight);

      matrix[codes[i]][codes[j]] = overlapPct;
      matrix[codes[j]][codes[i]] = overlapPct;

      pairs.push({
        codeA: codes[i],
        nameA: entryA.scheme.schemeName,
        codeB: codes[j],
        nameB: entryB.scheme.schemeName,
        overlapPct,
        commonCount: commonHoldings.length,
        uniqueCountA: onlyAHoldings.length,
        uniqueCountB: onlyBHoldings.length,
        totalWeightA: entryA.holdings.reduce((s, h) => s + h.weightPct, 0),
        totalWeightB: entryB.holdings.reduce((s, h) => s + h.weightPct, 0),
        dateMismatch: Boolean(
          entryA.disclosure.disclosureDate &&
            entryB.disclosure.disclosureDate &&
            entryA.disclosure.disclosureDate !== entryB.disclosure.disclosureDate
        ),
        dateA: entryA.disclosure.disclosureDate,
        dateB: entryB.disclosure.disclosureDate,
        commonHoldings,
        onlyAHoldings,
        onlyBHoldings,
      });
    }
  }

  return {
    holdings,
    sectors,
    marketCapExposure,
    coveredValue,
    uncoveredValue: Math.max(0, totalPortfolioValue - coveredValue),
    totalPortfolioValue,
    coveragePct: totalPortfolioValue > 0 ? (coveredValue / totalPortfolioValue) * 100 : 0,
    unmatchedHoldingCount,
    duplicateRowsMerged,
    concentration: {
      top5HoldingsPct,
      top10HoldingsPct,
      top5Holdings,
      top10Holdings,
      topSector: sectors[0] ?? null,
      topAmc,
      topScheme,
      holdingHhi,
      schemeHhi,
      holdingRiskLevel: classifyHhi(holdingHhi, holdings.length),
      schemeRiskLevel: classifyHhi(schemeHhi, schemes.length),
      warnings,
    },
    overlapMatrix: {
      codes,
      names,
      matrix,
      pairs: pairs.sort((a, b) => b.overlapPct - a.overlapPct),
    },
  };
}

function pearsonCorrelation(xs: number[], ys: number[]): number | null {
  const n = Math.min(xs.length, ys.length);
  if (n < 10) return null;
  let sumX = 0;
  let sumY = 0;
  for (let i = 0; i < n; i += 1) {
    sumX += xs[i];
    sumY += ys[i];
  }
  const meanX = sumX / n;
  const meanY = sumY / n;
  let num = 0;
  let denX = 0;
  let denY = 0;
  for (let i = 0; i < n; i += 1) {
    const dx = xs[i] - meanX;
    const dy = ys[i] - meanY;
    num += dx * dy;
    denX += dx * dx;
    denY += dy * dy;
  }
  if (denX === 0 || denY === 0) return null;
  return num / Math.sqrt(denX * denY);
}

/**
 * Computes NAV-weighted historical portfolio analytics strictly over the shared
 * overlapping date window of schemes with verified historical NAV series.
 */
export function computePortfolioRiskAnalytics(
  schemes: PortfolioSchemeEntry[],
  navSeriesByCode: Record<string, NavDataPoint[]>,
  riskFreeRatePct = 6.5
): PortfolioRiskAnalytics | null {
  const skippedSchemes: string[] = [];
  const validSchemes = schemes.filter((s) => {
    const pts = navSeriesByCode[s.schemeCode];
    if (!pts || pts.length < 20 || s.currentValue <= 0) {
      skippedSchemes.push(s.schemeName);
      return false;
    }
    return true;
  });

  if (validSchemes.length === 0) return null;

  const totalValidValue = validSchemes.reduce((s, sc) => s + sc.currentValue, 0);
  if (totalValidValue <= 0) return null;

  let commonStartTarget = navSeriesByCode[validSchemes[0].schemeCode][0].date;
  let commonEndTarget =
    navSeriesByCode[validSchemes[0].schemeCode][
      navSeriesByCode[validSchemes[0].schemeCode].length - 1
    ].date;

  for (const s of validSchemes) {
    const pts = navSeriesByCode[s.schemeCode];
    if (pts[0].date > commonStartTarget) commonStartTarget = pts[0].date;
    if (pts[pts.length - 1].date < commonEndTarget) commonEndTarget = pts[pts.length - 1].date;
  }

  if (commonStartTarget >= commonEndTarget) return null;

  const startSnaps = validSchemes.map((s) =>
    findNavOnOrAfter(navSeriesByCode[s.schemeCode], commonStartTarget)
  );
  const endSnaps = validSchemes.map((s) =>
    findNavOnOrBefore(navSeriesByCode[s.schemeCode], commonEndTarget)
  );
  if (startSnaps.some((p) => !p) || endSnaps.some((p) => !p)) return null;

  const commonStartDate = startSnaps.map((p) => p!.date).reduce((a, b) => (a > b ? a : b));
  const commonEndDate = endSnaps.map((p) => p!.date).reduce((a, b) => (a < b ? a : b));
  if (commonStartDate >= commonEndDate) return null;

  // Build union of business dates inside overlapping window
  const dateSet = new Set<string>();
  for (const s of validSchemes) {
    for (const pt of navSeriesByCode[s.schemeCode]) {
      if (pt.date >= commonStartDate && pt.date <= commonEndDate) {
        dateSet.add(pt.date);
      }
    }
  }
  const dates = Array.from(dateSet).sort();
  if (dates.length < 15) return null;

  // Forward-fill each scheme inside the overlapping window only
  const alignedNavs: Record<string, number[]> = {};
  const weights: Record<string, number> = {};
  for (const s of validSchemes) {
    weights[s.schemeCode] = s.currentValue / totalValidValue;
    const pts = navSeriesByCode[s.schemeCode];
    const startPt = findNavOnOrBefore(pts, commonStartDate) ?? pts[0];
    let lastNav = startPt.nav;
    const lookup = new Map<string, number>(pts.map((p) => [p.date, p.nav]));
    alignedNavs[s.schemeCode] = dates.map((d) => {
      const hit = lookup.get(d);
      if (hit !== undefined && hit > 0) lastNav = hit;
      return lastNav;
    });
  }

  // Buy-and-hold normalized weighted index starting at 100
  const baseNavs: Record<string, number> = {};
  for (const s of validSchemes) {
    baseNavs[s.schemeCode] = alignedNavs[s.schemeCode][0];
  }
  const portfolioPoints: NavDataPoint[] = dates.map((date, idx) => {
    let indexVal = 0;
    for (const s of validSchemes) {
      indexVal += weights[s.schemeCode] * (alignedNavs[s.schemeCode][idx] / baseNavs[s.schemeCode]) * 100;
    }
    return { date, nav: indexVal };
  });

  // Daily returns for correlation & std dev
  const dailyReturnsByCode: Record<string, number[]> = {};
  for (const s of validSchemes) {
    const arr = alignedNavs[s.schemeCode];
    const rets: number[] = [];
    for (let i = 1; i < arr.length; i += 1) {
      rets.push(arr[i - 1] > 0 ? arr[i] / arr[i - 1] - 1 : 0);
    }
    dailyReturnsByCode[s.schemeCode] = rets;
  }

  const portfolioDailyReturns: number[] = [];
  for (let i = 1; i < portfolioPoints.length; i += 1) {
    portfolioDailyReturns.push(portfolioPoints[i].nav / portfolioPoints[i - 1].nav - 1);
  }
  const meanDaily =
    portfolioDailyReturns.reduce((s, r) => s + r, 0) / portfolioDailyReturns.length;
  const varianceDaily =
    portfolioDailyReturns.reduce((s, r) => s + (r - meanDaily) ** 2, 0) /
    Math.max(1, portfolioDailyReturns.length - 1);
  const dailyStdDevPct = Math.sqrt(varianceDaily) * 100;

  const riskMetrics = calculateNavRiskMetrics(portfolioPoints);
  const daysSpan = diffDaysIso(commonStartDate, commonEndDate);
  const annualizedReturnPct =
    daysSpan >= 360
      ? calculateCagr(portfolioPoints[0].nav, portfolioPoints[portfolioPoints.length - 1].nav, commonStartDate, commonEndDate)
      : calculateAbsoluteReturn(portfolioPoints[0].nav, portfolioPoints[portfolioPoints.length - 1].nav);

  const sharpeRatio =
    annualizedReturnPct !== null &&
    daysSpan >= 360 &&
    riskMetrics.annualizedVolatilityPct !== null &&
    riskMetrics.annualizedVolatilityPct > 0
      ? (annualizedReturnPct - riskFreeRatePct) / riskMetrics.annualizedVolatilityPct
      : null;

  const sampleStep = Math.max(1, Math.floor(riskMetrics.drawdownSeries.length / 260));
  const series: PortfolioRiskSeriesPoint[] = riskMetrics.drawdownSeries
    .filter(
      (pt, idx) =>
        idx % sampleStep === 0 ||
        idx === riskMetrics.drawdownSeries.length - 1 ||
        pt.date === riskMetrics.maxDrawdownPeakDate ||
        pt.date === riskMetrics.maxDrawdownTroughDate
    )
    .map((pt) => ({
      date: pt.date,
      portfolioIndex: pt.nav,
      drawdownPct: pt.drawdownPct,
    }));

  const codes = validSchemes.map((s) => s.schemeCode);
  const labels: Record<string, string> = {};
  const corrValues: Record<string, Record<string, number | null>> = {};
  for (const s of validSchemes) {
    labels[s.schemeCode] = s.schemeName;
    corrValues[s.schemeCode] = {};
  }
  for (let i = 0; i < codes.length; i += 1) {
    corrValues[codes[i]][codes[i]] = 1;
    for (let j = i + 1; j < codes.length; j += 1) {
      const c = pearsonCorrelation(dailyReturnsByCode[codes[i]], dailyReturnsByCode[codes[j]]);
      corrValues[codes[i]][codes[j]] = c;
      corrValues[codes[j]][codes[i]] = c;
    }
  }

  const schemeContributions = validSchemes.map((s) => {
    const pts = navSeriesByCode[s.schemeCode];
    const alignedSlice = dates.map((date, idx) => ({ date, nav: alignedNavs[s.schemeCode][idx] }));
    const sm = calculateNavRiskMetrics(alignedSlice);
    return {
      schemeCode: s.schemeCode,
      label: s.schemeName,
      weightPct: weights[s.schemeCode] * 100,
      inceptionDate: pts[0].date,
      latestDate: pts[pts.length - 1].date,
      cagrPct:
        daysSpan >= 360
          ? calculateCagr(alignedSlice[0].nav, alignedSlice[alignedSlice.length - 1].nav, commonStartDate, commonEndDate)
          : calculateAbsoluteReturn(alignedSlice[0].nav, alignedSlice[alignedSlice.length - 1].nav),
      volatilityPct: sm.annualizedVolatilityPct,
      maxDrawdownPct: sm.maxDrawdownPct,
    };
  });

  const limitations: string[] = [
    `Calculated over the shared overlapping NAV window (${commonStartDate} to ${commonEndDate}, ${dates.length} trading observations). Younger schemes shorten the common backtest window.`,
    'Historical simulation weights schemes at your current portfolio weights (constant buy-and-hold drift from the start date) and does not replicate past rebalancing or SIP timing.',
    `Sharpe ratio uses an editable assumed risk-free rate of ${riskFreeRatePct.toFixed(2)}% p.a. (default Indian T-Bill / G-Sec proxy).`,
  ];
  if (skippedSchemes.length > 0) {
    limitations.push(
      `Excluded ${skippedSchemes.length} scheme(s) lacking sufficient verified AMFI NAV history: ${skippedSchemes.join(', ')}.`
    );
  }

  return {
    commonStartDate,
    commonEndDate,
    observationDays: dates.length,
    annualizedReturnPct,
    annualizedVolatilityPct: riskMetrics.annualizedVolatilityPct,
    dailyStdDevPct,
    maxDrawdownPct: riskMetrics.maxDrawdownPct,
    maxDrawdownPeakDate: riskMetrics.maxDrawdownPeakDate,
    maxDrawdownTroughDate: riskMetrics.maxDrawdownTroughDate,
    recoveredDate: riskMetrics.recoveredDate,
    sharpeRatio,
    riskFreeRatePct,
    series,
    schemeContributions,
    correlation: { codes, labels, values: corrValues },
    rolling1Y: calculateRollingReturns(portfolioPoints, 1, riskFreeRatePct),
    rolling3Y: calculateRollingReturns(portfolioPoints, 3, riskFreeRatePct),
    rolling5Y: calculateRollingReturns(portfolioPoints, 5, riskFreeRatePct),
    skippedSchemes,
    limitations,
  };
}
