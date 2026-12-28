import type { DirectoryScheme, SchemeMetricsSummary } from '../types';
import {
  FUND_HOUSE_CATEGORY_ORDER,
  type FundHouseCategoryAllocationItem,
  type FundHouseCategoryKey,
  type FundHouseDetailResponse,
  type FundHouseDirectoryResponse,
  type FundHouseDirectoryRow,
  type FundHouseOfficialLinks,
  type FundHousePeerPeriodSummary,
  type FundHousePlanFilter,
  type FundHouseSchemePeerRank,
  type FundHouseSchemeRow,
  type FundHouseSchemeVariant,
  type FundHouseTopSubCategoryItem,
} from '../types/fundHouse';

export interface SchemeAumRecord {
  aumCr: number;
  asOfDate: string | null;
}

export function createEmptyCategoryCounts(): Record<FundHouseCategoryKey, number> {
  return {
    Equity: 0,
    Hybrid: 0,
    Debt: 0,
    'Index & ETF': 0,
    'Gold & Silver': 0,
    'Solution-oriented': 0,
    SIF: 0,
    Other: 0,
  };
}

export function createEmptyCategoryAum(): Record<FundHouseCategoryKey, number | null> {
  return {
    Equity: null,
    Hybrid: null,
    Debt: null,
    'Index & ETF': null,
    'Gold & Silver': null,
    'Solution-oriented': null,
    SIF: null,
    Other: null,
  };
}

export function isOpenEndedScheme(scheme: Pick<DirectoryScheme, 'schemeType' | 'schemeName'>): boolean {
  const typeLower = (scheme.schemeType ?? '').toLowerCase();
  if (typeLower.includes('close ended') || typeLower.includes('interval')) {
    return false;
  }
  const nameLower = (scheme.schemeName ?? '').toLowerCase();
  if (/\bfmp\b|\bfixed maturity plan\b/i.test(nameLower)) {
    return false;
  }
  return true;
}

/**
 * Removes trailing legal/mutual fund boilerplate to create concise display labels and slugs.
 */
export function stripAmcSuffix(amcName: string): string {
  return amcName
    .trim()
    .replace(
      /\s+(Mutual\s+Fund|Asset\s+Management(\s+Company|\s+Co\.?)?(\s+Ltd\.?|\s+Private\s+Limited|\s+Pvt\.?\s*Ltd\.?)?)$/i,
      ''
    )
    .replace(/\s+/g, ' ')
    .trim();
}

export function slugifyAmcName(amcName: string): string {
  const base = stripAmcSuffix(amcName) || amcName.trim();
  const slug = base
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'unknown-amc';
}

export function cleanSubCategoryLabel(raw: string): string {
  return raw
    .replace(/\s+/g, ' ')
    .replace(/\s*\/\s*/g, ' / ')
    .replace(/\bOther ETFs\b/i, 'Other ETFs')
    .trim();
}

/**
 * Maps an AMFI scheme row strictly into the Fund House View taxonomy.
 * SIF is only assigned when AMFI schemeCategory/schemeType explicitly denotes a Specialized Investment Fund.
 */
export function mapToFundHouseCategory(
  scheme: Pick<DirectoryScheme, 'assetClass' | 'schemeCategory' | 'schemeType' | 'schemeName' | 'subCategory'>
): FundHouseCategoryKey {
  const catLower = `${scheme.schemeCategory} ${scheme.schemeType}`.toLowerCase();
  const nameLower = scheme.schemeName.toLowerCase();

  if (
    /\bspecialized investment fund\b/i.test(catLower) ||
    /\bsif\b/i.test(scheme.schemeCategory) ||
    /\bsif\b/i.test(scheme.schemeType)
  ) {
    return 'SIF';
  }

  if (
    scheme.assetClass === 'Commodities' ||
    /\b(gold|silver)\b/i.test(catLower) ||
    /\b(gold|silver)\s+(etf|fund|fof|exchange traded|saving|bees)\b/i.test(nameLower)
  ) {
    return 'Gold & Silver';
  }

  switch (scheme.assetClass) {
    case 'Equity':
      return 'Equity';
    case 'Hybrid':
      return 'Hybrid';
    case 'Debt':
      return 'Debt';
    case 'Index & ETF':
      return 'Index & ETF';
    case 'Solution-Oriented':
      return 'Solution-oriented';
    default:
      return 'Other';
  }
}

/**
 * Strips plan/option tokens from AMFI scheme names so Direct/Regular x Growth/IDCW rows
 * collapse into a single unique mutual fund family without double counting.
 */
export function normalizeBaseSchemeName(rawName: string): string {
  let cleaned = rawName.trim();
  const patterns = [
    /\s*-\s*(direct|regular|retail|institutional)\s*(plan)?\b/gi,
    /\s*\(\s*(direct|regular|retail|institutional)\s*(plan)?\s*\)/gi,
    /\s*-\s*(growth|idcw|dividend|bonus|payout|reinvestment)(\s*(option|plan|payout|reinvestment|monthly|quarterly|annual|yearly|daily|weekly|fortnightly|half\s*yearly))*$/gi,
    /\s*-\s*(monthly|quarterly|annual|yearly|daily|weekly|fortnightly|half\s*yearly)\s*(idcw|dividend|payout|reinvestment)?$/gi,
    /\s+(direct|regular)\s+plan$/gi,
    /\s+(growth|idcw|dividend)\s*(option)?$/gi,
    /\s+-\s*(option\s*[a-z0-9]+)$/gi,
  ];

  for (let pass = 0; pass < 3; pass += 1) {
    const before = cleaned;
    for (const pattern of patterns) {
      cleaned = cleaned.replace(pattern, '');
    }
    cleaned = cleaned.replace(/[\s\-–]+$/g, '').replace(/\s+/g, ' ').trim();
    if (cleaned === before) break;
  }

  return cleaned || rawName.trim();
}

function variantPriority(option: FundHouseSchemeVariant['option']): number {
  switch (option) {
    case 'Growth':
      return 3;
    case 'Bonus':
      return 2;
    case 'IDCW':
      return 1;
    default:
      return 0;
  }
}

function pickBetterVariant(
  existing: FundHouseSchemeVariant | null,
  candidate: FundHouseSchemeVariant
): FundHouseSchemeVariant {
  if (!existing) return candidate;
  const exPrio = variantPriority(existing.option);
  const candPrio = variantPriority(candidate.option);
  if (candPrio !== exPrio) {
    return candPrio > exPrio ? candidate : existing;
  }
  const exHasNoise = /reinvest|payout|monthly|quarterly|weekly|daily/i.test(existing.fullName);
  const candHasNoise = /reinvest|payout|monthly|quarterly|weekly|daily/i.test(candidate.fullName);
  if (exHasNoise !== candHasNoise) {
    return candHasNoise ? existing : candidate;
  }
  if (candidate.latestNavDate && (!existing.latestNavDate || candidate.latestNavDate > existing.latestNavDate)) {
    return candidate;
  }
  return existing;
}

function toVariant(scheme: DirectoryScheme): FundHouseSchemeVariant {
  return {
    schemeCode: scheme.schemeCode,
    fullName: scheme.fullName,
    latestNav: scheme.latestNav,
    latestNavDate: scheme.latestNavDate,
    option: scheme.option,
    isinGrowth: scheme.isinGrowth,
  };
}

/**
 * Deduplicates raw AMFI NAVAll rows belonging to a single AMC into unique fund families.
 * Preserves the best Direct and Regular variant (preferring Growth over IDCW) for accurate returns toggling.
 */
export function groupSchemesIntoFamilies(
  amcSchemes: DirectoryScheme[],
  aumByScheme?: ReadonlyMap<string, SchemeAumRecord>
): FundHouseSchemeRow[] {
  const familyMap = new Map<
    string,
    {
      familyId: string;
      schemeName: string;
      category: FundHouseCategoryKey;
      subCategory: string;
      rawCategory: string;
      schemeType: string;
      direct: FundHouseSchemeVariant | null;
      regular: FundHouseSchemeVariant | null;
      fallback: FundHouseSchemeVariant | null;
      aumCr: number | null;
      aumDate: string | null;
      latestNavDate: string | null;
    }
  >();

  for (const s of amcSchemes) {
    const baseName = normalizeBaseSchemeName(s.schemeName);
    const category = mapToFundHouseCategory(s);
    const key = `${category}::${baseName.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()}`;

    let family = familyMap.get(key);
    if (!family) {
      family = {
        familyId: key,
        schemeName: baseName,
        category,
        subCategory: cleanSubCategoryLabel(s.subCategory || category),
        rawCategory: s.schemeCategory || category,
        schemeType: s.schemeType || '',
        direct: null,
        regular: null,
        fallback: null,
        aumCr: null,
        aumDate: null,
        latestNavDate: null,
      };
      familyMap.set(key, family);
    }

    const variant = toVariant(s);
    if (s.plan === 'Direct') {
      family.direct = pickBetterVariant(family.direct, variant);
    } else if (s.plan === 'Regular') {
      family.regular = pickBetterVariant(family.regular, variant);
    } else {
      family.fallback = pickBetterVariant(family.fallback, variant);
    }

    if (s.latestNavDate && (!family.latestNavDate || s.latestNavDate > family.latestNavDate)) {
      family.latestNavDate = s.latestNavDate;
    }

    if (aumByScheme) {
      const aum = aumByScheme.get(s.schemeCode);
      if (aum && Number.isFinite(aum.aumCr) && aum.aumCr > 0) {
        if (family.aumCr === null || aum.aumCr > family.aumCr) {
          family.aumCr = aum.aumCr;
          family.aumDate = aum.asOfDate;
        }
      }
    }
  }

  const rows: FundHouseSchemeRow[] = [];
  for (const f of familyMap.values()) {
    const direct = f.direct ?? (f.regular ? null : f.fallback);
    const regular = f.regular ?? null;
    const primary = direct ?? regular ?? f.fallback;
    if (!primary) continue;

    rows.push({
      familyId: f.familyId,
      schemeName: f.schemeName,
      category: f.category,
      subCategory: f.subCategory,
      rawCategory: f.rawCategory,
      schemeType: f.schemeType,
      aumCr: f.aumCr,
      aumDate: f.aumDate,
      direct,
      regular,
      primarySchemeCode: primary.schemeCode,
      latestNavDate: f.latestNavDate,
    });
  }

  return rows;
}

export function buildAvailabilityFlags(aumAvailable: boolean) {
  return {
    aumAvailable,
    aumNote: aumAvailable
      ? 'AUM figures reflect verified scheme-level disclosures where reported.'
      : 'Scheme AUM is not included in the live AMFI NAVAll.txt or MFapi feeds. ShriNivesh displays live MFapi trailing returns, volatility, max drawdown, and cross-AMC category peer quartiles instead.',
    benchmarkAvailable: false,
    benchmarkNote:
      'Scheme-to-TRI benchmark return series are not provided by MFapi. Category comparisons measure each active fund against its live cross-AMC AMFI sub-category peer median and quartiles.',
    peerQuartilesAvailable: true,
    peerQuartilesNote:
      'Active funds are ranked inside their exact AMFI sub-category across all Indian AMCs using live MFapi trailing CAGR returns (minimum 4 peers required).',
    returnsSource: 'MFapi historical NAV series (1Y / 3Y / 5Y CAGR, Volatility & Max Drawdown)',
    directorySource: 'AMFI official daily NAVAll.txt feed',
  };
}

export function computeFundHouseAumCoverage(schemes: Pick<FundHouseSchemeRow, 'aumCr'>[]): {
  covered: number;
  total: number;
  hasAny: boolean;
  isPartial: boolean;
  label: string;
} {
  const total = schemes.length;
  const covered = schemes.filter((s) => s.aumCr !== null && Number.isFinite(s.aumCr)).length;
  const hasAny = covered > 0;
  const isPartial = hasAny && covered < total;
  const label = !hasAny
    ? 'AUM not disclosed in live NAV feed'
    : isPartial
      ? `Based on ${covered} of ${total} funds with disclosed AUM`
      : `All ${total} funds have disclosed AUM`;
  return { covered, total, hasAny, isPartial, label };
}

/**
 * Aggregates the complete live AMFI scheme universe into the Fund House Directory.
 * Defaults to open-ended funds (excluding closed-ended FMPs and interval funds).
 */
export function buildFundHouseDirectory(
  allSchemes: DirectoryScheme[],
  options?: {
    aumByScheme?: ReadonlyMap<string, SchemeAumRecord>;
    verifiedWebsites?: ReadonlySet<string>;
    latestDate?: string | null;
    isStale?: boolean;
    includeClosedEnded?: boolean;
  }
): FundHouseDirectoryResponse {
  const aumByScheme = options?.aumByScheme;
  const verifiedWebsites = options?.verifiedWebsites;
  const includeClosedEnded = Boolean(options?.includeClosedEnded);

  const byAmc = new Map<string, { active: DirectoryScheme[]; excludedClosedCount: number }>();
  let totalClosedExcluded = 0;

  for (const s of allSchemes) {
    const amc = s.fundHouse?.trim();
    if (!amc || amc === 'Unknown AMC') continue;
    let bucket = byAmc.get(amc);
    if (!bucket) {
      bucket = { active: [], excludedClosedCount: 0 };
      byAmc.set(amc, bucket);
    }
    if (!includeClosedEnded && !isOpenEndedScheme(s)) {
      bucket.excludedClosedCount += 1;
      totalClosedExcluded += 1;
    } else {
      bucket.active.push(s);
    }
  }

  const rows: FundHouseDirectoryRow[] = [];
  let totalFunds = 0;
  let totalVariants = 0;
  let totalAumCrSum = 0;
  let aumCoveredAmcs = 0;
  let aumCoveredFunds = 0;
  let latestNavDate: string | null = options?.latestDate ?? null;
  let aumAsOfDate: string | null = null;

  for (const [name, bucket] of byAmc.entries()) {
    if (bucket.active.length === 0) continue;
    const slug = slugifyAmcName(name);
    const families = groupSchemesIntoFamilies(bucket.active, aumByScheme);
    const categoryCounts = createEmptyCategoryCounts();
    const categoryAumCr = createEmptyCategoryAum();

    let amcAumSum = 0;
    let amcAumCount = 0;
    let amcLatestNavDate: string | null = null;

    for (const f of families) {
      categoryCounts[f.category] += 1;
      if (f.latestNavDate && (!amcLatestNavDate || f.latestNavDate > amcLatestNavDate)) {
        amcLatestNavDate = f.latestNavDate;
      }
      if (f.aumCr !== null && Number.isFinite(f.aumCr) && f.aumCr > 0) {
        amcAumSum += f.aumCr;
        amcAumCount += 1;
        categoryAumCr[f.category] = (categoryAumCr[f.category] ?? 0) + f.aumCr;
        if (f.aumDate && (!aumAsOfDate || f.aumDate > aumAsOfDate)) {
          aumAsOfDate = f.aumDate;
        }
      }
    }

    if (amcLatestNavDate && (!latestNavDate || amcLatestNavDate > latestNavDate)) {
      latestNavDate = amcLatestNavDate;
    }

    totalFunds += families.length;
    totalVariants += bucket.active.length;
    if (amcAumCount > 0) {
      totalAumCrSum += amcAumSum;
      aumCoveredAmcs += 1;
      aumCoveredFunds += amcAumCount;
    }

    rows.push({
      slug,
      name,
      shortName: stripAmcSuffix(name) || name,
      totalAumCr: amcAumCount > 0 ? amcAumSum : null,
      aumSharePct: null,
      fundSharePct: 0,
      aumRank: null,
      lineupRank: 0,
      aumCoveredSchemes: amcAumCount,
      fundCount: families.length,
      variantCount: bucket.active.length,
      closedEndedExcluded: bucket.excludedClosedCount,
      categoryCounts,
      categoryAumCr,
      latestNavDate: amcLatestNavDate,
      hasVerifiedWebsite: verifiedWebsites ? verifiedWebsites.has(slug) : false,
    });
  }

  // Assign lineup shares & rank by unique fund count
  const byFundCount = [...rows].sort((a, b) => b.fundCount - a.fundCount || a.name.localeCompare(b.name));
  byFundCount.forEach((r, idx) => {
    r.lineupRank = idx + 1;
    r.fundSharePct = totalFunds > 0 ? (r.fundCount / totalFunds) * 100 : 0;
  });

  const hasAnyAum = totalAumCrSum > 0;
  if (hasAnyAum) {
    const ranked = [...rows]
      .filter((r) => r.totalAumCr !== null)
      .sort((a, b) => (b.totalAumCr ?? 0) - (a.totalAumCr ?? 0));
    ranked.forEach((r, idx) => {
      r.aumRank = idx + 1;
      r.aumSharePct = ((r.totalAumCr ?? 0) / totalAumCrSum) * 100;
    });
    rows.sort((a, b) => (b.totalAumCr ?? -1) - (a.totalAumCr ?? -1) || b.fundCount - a.fundCount);
  } else {
    rows.sort((a, b) => b.fundCount - a.fundCount || a.name.localeCompare(b.name));
  }

  return {
    items: rows,
    summary: {
      totalAmcs: rows.length,
      totalFunds,
      totalVariants,
      closedEndedExcluded: totalClosedExcluded,
      includeClosedEnded,
      totalAumCr: hasAnyAum ? totalAumCrSum : null,
      aumCoveredAmcs,
      aumCoveredFunds,
      latestNavDate,
      aumAsOfDate,
    },
    availability: buildAvailabilityFlags(hasAnyAum),
    fetchedAt: new Date().toISOString(),
    isStale: Boolean(options?.isStale),
  };
}

/**
 * Builds complete AMC-level analytics for /research/fund-house/:amcSlug.
 */
export function buildFundHouseDetail(
  amcSlug: string,
  allSchemes: DirectoryScheme[],
  options?: {
    aumByScheme?: ReadonlyMap<string, SchemeAumRecord>;
    officialLinks?: FundHouseOfficialLinks | null;
    latestDate?: string | null;
    isStale?: boolean;
    includeClosedEnded?: boolean;
  }
): FundHouseDetailResponse | null {
  const includeClosedEnded = Boolean(options?.includeClosedEnded);
  const directory = buildFundHouseDirectory(allSchemes, {
    aumByScheme: options?.aumByScheme,
    latestDate: options?.latestDate,
    isStale: options?.isStale,
    includeClosedEnded,
  });

  const dirRow = directory.items.find((item) => item.slug === amcSlug);
  if (!dirRow) return null;

  const amcSchemes = allSchemes.filter(
    (s) => s.fundHouse?.trim() === dirRow.name && (includeClosedEnded || isOpenEndedScheme(s))
  );
  const families = groupSchemesIntoFamilies(amcSchemes, options?.aumByScheme);

  const hasAmcAum = dirRow.totalAumCr !== null && dirRow.totalAumCr > 0;
  families.sort((a, b) => {
    if (hasAmcAum) {
      const diff = (b.aumCr ?? -1) - (a.aumCr ?? -1);
      if (diff !== 0) return diff;
    }
    return a.schemeName.localeCompare(b.schemeName);
  });

  const totalFunds = families.length;

  const categoryAllocation: FundHouseCategoryAllocationItem[] = FUND_HOUSE_CATEGORY_ORDER.map(
    (category) => {
      const fundCount = dirRow.categoryCounts[category];
      const aumCr = dirRow.categoryAumCr[category];
      return {
        category,
        fundCount,
        fundSharePct: totalFunds > 0 ? (fundCount / totalFunds) * 100 : 0,
        aumCr,
        aumSharePct: hasAmcAum && aumCr !== null ? (aumCr / (dirRow.totalAumCr ?? 1)) * 100 : null,
      };
    }
  ).filter((c) => c.fundCount > 0);

  categoryAllocation.sort((a, b) =>
    hasAmcAum ? (b.aumCr ?? -1) - (a.aumCr ?? -1) : b.fundCount - a.fundCount
  );

  const subCatMap = new Map<
    string,
    { subCategory: string; category: FundHouseCategoryKey; fundCount: number; aumCr: number | null }
  >();
  for (const f of families) {
    const key = f.subCategory || f.category;
    let entry = subCatMap.get(key);
    if (!entry) {
      entry = { subCategory: key, category: f.category, fundCount: 0, aumCr: null };
      subCatMap.set(key, entry);
    }
    entry.fundCount += 1;
    if (f.aumCr !== null && Number.isFinite(f.aumCr)) {
      entry.aumCr = (entry.aumCr ?? 0) + f.aumCr;
    }
  }

  const topSubCategories: FundHouseTopSubCategoryItem[] = Array.from(subCatMap.values())
    .map((item) => ({
      ...item,
      fundSharePct: totalFunds > 0 ? (item.fundCount / totalFunds) * 100 : 0,
      aumSharePct:
        hasAmcAum && item.aumCr !== null ? (item.aumCr / (dirRow.totalAumCr ?? 1)) * 100 : null,
    }))
    .sort((a, b) =>
      hasAmcAum
        ? (b.aumCr ?? -1) - (a.aumCr ?? -1) || b.fundCount - a.fundCount
        : b.fundCount - a.fundCount || a.subCategory.localeCompare(b.subCategory)
    )
    .slice(0, 5);

  let largestFund: FundHouseDetailResponse['summary']['largestFund'] = null;
  if (hasAmcAum) {
    const topWithAum = families
      .filter((f): f is FundHouseSchemeRow & { aumCr: number } => f.aumCr !== null)
      .sort((a, b) => b.aumCr - a.aumCr)[0];
    if (topWithAum) {
      largestFund = {
        schemeCode: topWithAum.primarySchemeCode,
        schemeName: topWithAum.schemeName,
        aumCr: topWithAum.aumCr,
        category: topWithAum.category,
      };
    }
  }

  const biggestByFunds = [...categoryAllocation].sort((a, b) => b.fundCount - a.fundCount)[0];
  const biggestByAum = hasAmcAum
    ? [...categoryAllocation]
        .filter(
          (c): c is FundHouseCategoryAllocationItem & { aumCr: number; aumSharePct: number } =>
            c.aumCr !== null && c.aumSharePct !== null
        )
        .sort((a, b) => b.aumCr - a.aumCr)[0]
    : undefined;

  const aumAsOfDate = families.reduce<string | null>(
    (acc, f) => (f.aumDate && (!acc || f.aumDate > acc) ? f.aumDate : acc),
    null
  );

  return {
    slug: dirRow.slug,
    name: dirRow.name,
    shortName: dirRow.shortName,
    summary: {
      totalAumCr: dirRow.totalAumCr,
      aumRank: dirRow.aumRank,
      lineupRank: dirRow.lineupRank,
      totalAmcs: directory.summary.totalAmcs,
      aumSharePct: dirRow.aumSharePct,
      fundSharePct: dirRow.fundSharePct,
      aumAsOfDate,
      aumCoveredFunds: dirRow.aumCoveredSchemes,
      totalFunds,
      totalVariants: dirRow.variantCount,
      closedEndedExcluded: dirRow.closedEndedExcluded,
      categoryCounts: dirRow.categoryCounts,
      largestFund,
      biggestCategoryByFunds: biggestByFunds
        ? {
            category: biggestByFunds.category,
            fundCount: biggestByFunds.fundCount,
            sharePct: biggestByFunds.fundSharePct,
          }
        : null,
      biggestCategoryByAum: biggestByAum
        ? {
            category: biggestByAum.category,
            aumCr: biggestByAum.aumCr,
            sharePct: biggestByAum.aumSharePct,
          }
        : null,
      latestNavDate: dirRow.latestNavDate,
    },
    categoryAllocation,
    topSubCategories,
    schemes: families,
    officialLinks: options?.officialLinks ?? null,
    availability: buildAvailabilityFlags(hasAmcAum),
    fetchedAt: new Date().toISOString(),
    isStale: Boolean(options?.isStale),
  };
}

/**
 * Pure statistical median helper.
 */
export function computeMedian(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid];
  return (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * Assigns a 1..4 quartile rank (1 = Top quarter, 4 = Bottom quarter) within a descending array of values.
 * Requires at least 4 peers.
 */
export function assignQuartileDescending(
  value: number | null | undefined,
  peerValues: number[]
): 1 | 2 | 3 | 4 | null {
  if (value === null || value === undefined || !Number.isFinite(value) || peerValues.length < 4) {
    return null;
  }
  const sortedDesc = [...peerValues].sort((a, b) => b - a);
  const idx = sortedDesc.findIndex((v) => v <= value);
  const rank = idx === -1 ? sortedDesc.length - 1 : idx;
  const pct = rank / sortedDesc.length;
  if (pct < 0.25) return 1;
  if (pct < 0.5) return 2;
  if (pct < 0.75) return 3;
  return 4;
}

/**
 * Computes real cross-AMC category peer quartiles & median comparisons for active schemes
 * (excludes Index & ETF, identical to industry convention).
 */
export function computeCrossAmcPeerStats(
  amcSlug: string,
  allOpenEndedSchemes: DirectoryScheme[],
  metricsByCode: Readonly<Record<string, Pick<SchemeMetricsSummary, 'cagr3YPct' | 'cagr5YPct'>>>,
  plan: FundHousePlanFilter
): {
  periods: FundHousePeerPeriodSummary[];
  bySchemeCode: Record<string, FundHouseSchemePeerRank>;
} {
  // Build unique families across ALL AMCs grouped by AMFI subCategory
  const byAmcMap = new Map<string, DirectoryScheme[]>();
  for (const s of allOpenEndedSchemes) {
    const amc = s.fundHouse?.trim();
    if (!amc || amc === 'Unknown AMC') continue;
    let list = byAmcMap.get(amc);
    if (!list) {
      list = [];
      byAmcMap.set(amc, list);
    }
    list.push(s);
  }

  const peerValues3Y = new Map<string, number[]>();
  const peerValues5Y = new Map<string, number[]>();
  const amcActiveFamilies: Array<{ row: FundHouseSchemeRow; code: string }> = [];

  for (const [amcName, amcSchemes] of byAmcMap.entries()) {
    const slug = slugifyAmcName(amcName);
    const families = groupSchemesIntoFamilies(amcSchemes);
    for (const f of families) {
      // Rank active funds among active funds (Index & ETF excluded from active track record quartiles)
      if (f.category === 'Index & ETF') continue;
      const code = getPlanSchemeCode(f, plan);
      if (!code) continue;

      if (slug === amcSlug) {
        amcActiveFamilies.push({ row: f, code });
      }

      const m = metricsByCode[code];
      if (!m) continue;
      const key = f.subCategory;
      if (typeof m.cagr3YPct === 'number' && Number.isFinite(m.cagr3YPct)) {
        const arr = peerValues3Y.get(key) ?? [];
        arr.push(m.cagr3YPct);
        peerValues3Y.set(key, arr);
      }
      if (typeof m.cagr5YPct === 'number' && Number.isFinite(m.cagr5YPct)) {
        const arr = peerValues5Y.get(key) ?? [];
        arr.push(m.cagr5YPct);
        peerValues5Y.set(key, arr);
      }
    }
  }

  const bySchemeCode: Record<string, FundHouseSchemePeerRank> = {};
  const q3Counts: [number, number, number, number] = [0, 0, 0, 0];
  const q5Counts: [number, number, number, number] = [0, 0, 0, 0];
  let beatMed3 = 0;
  let compMed3 = 0;
  let beatMed5 = 0;
  let compMed5 = 0;

  for (const { row, code } of amcActiveFamilies) {
    const m = metricsByCode[code];
    const peers3 = peerValues3Y.get(row.subCategory) ?? [];
    const peers5 = peerValues5Y.get(row.subCategory) ?? [];
    const med3 = peers3.length >= 4 ? computeMedian(peers3) : null;
    const med5 = peers5.length >= 4 ? computeMedian(peers5) : null;
    const q3 = assignQuartileDescending(m?.cagr3YPct ?? null, peers3);
    const q5 = assignQuartileDescending(m?.cagr5YPct ?? null, peers5);
    const vs3 = m?.cagr3YPct != null && med3 !== null ? m.cagr3YPct - med3 : null;
    const vs5 = m?.cagr5YPct != null && med5 !== null ? m.cagr5YPct - med5 : null;

    if (q3 !== null) q3Counts[q3 - 1] += 1;
    if (q5 !== null) q5Counts[q5 - 1] += 1;
    if (vs3 !== null) {
      compMed3 += 1;
      if (vs3 >= 0) beatMed3 += 1;
    }
    if (vs5 !== null) {
      compMed5 += 1;
      if (vs5 >= 0) beatMed5 += 1;
    }

    bySchemeCode[code] = {
      schemeCode: code,
      subCategory: row.subCategory,
      peerCount3Y: peers3.length,
      peerCount5Y: peers5.length,
      median3YPct: med3,
      median5YPct: med5,
      vsMedian3YPts: vs3,
      vsMedian5YPts: vs5,
      quartile3Y: q3,
      quartile5Y: q5,
    };
  }

  const total3 = q3Counts[0] + q3Counts[1] + q3Counts[2] + q3Counts[3];
  const total5 = q5Counts[0] + q5Counts[1] + q5Counts[2] + q5Counts[3];

  const periods: FundHousePeerPeriodSummary[] = [
    {
      period: '3Y',
      available: total3 > 0,
      quartileCounts: q3Counts,
      topHalfCount: q3Counts[0] + q3Counts[1],
      totalRanked: total3,
      beatMedianCount: beatMed3,
      totalComparedMedian: compMed3,
    },
    {
      period: '5Y',
      available: total5 > 0,
      quartileCounts: q5Counts,
      topHalfCount: q5Counts[0] + q5Counts[1],
      totalRanked: total5,
      beatMedianCount: beatMed5,
      totalComparedMedian: compMed5,
    },
  ];

  return { periods, bySchemeCode };
}

/**
 * Computes live AMC-level MFapi statistics for the 4 hero KPI cards.
 */
export function computeAmcLiveStats(
  schemes: FundHouseSchemeRow[],
  metricsByCode: Readonly<Record<string, SchemeMetricsSummary>>,
  plan: FundHousePlanFilter
): {
  avg3YCagr: number | null;
  avg5YCagr: number | null;
  count3Y: number;
  count5Y: number;
  top3YFund: { schemeCode: string; schemeName: string; cagr3YPct: number; subCategory: string } | null;
  longestFund: { schemeCode: string; schemeName: string; years: number } | null;
  avgConsistency3YPosPct: number | null;
  evaluatedCount: number;
} {
  const vals3Y: number[] = [];
  const vals5Y: number[] = [];
  const cons3Y: number[] = [];
  let evaluatedCount = 0;
  let top3YFund: { schemeCode: string; schemeName: string; cagr3YPct: number; subCategory: string } | null = null;
  let longestFund: { schemeCode: string; schemeName: string; years: number } | null = null;

  for (const s of schemes) {
    const code = getPlanSchemeCode(s, plan);
    if (!code) continue;
    const m = metricsByCode[code];
    if (!m || m.status !== 'ok') continue;
    evaluatedCount += 1;

    if (m.cagr3YPct !== null && Number.isFinite(m.cagr3YPct)) {
      vals3Y.push(m.cagr3YPct);
      if (!top3YFund || m.cagr3YPct > top3YFund.cagr3YPct) {
        top3YFund = {
          schemeCode: code,
          schemeName: s.schemeName,
          cagr3YPct: m.cagr3YPct,
          subCategory: s.subCategory,
        };
      }
    }
    if (m.cagr5YPct !== null && Number.isFinite(m.cagr5YPct)) {
      vals5Y.push(m.cagr5YPct);
    }
    if (m.consistency3YPosPct !== null && Number.isFinite(m.consistency3YPosPct)) {
      cons3Y.push(m.consistency3YPosPct);
    }
    if (m.trackRecordYears !== null && Number.isFinite(m.trackRecordYears)) {
      if (!longestFund || m.trackRecordYears > longestFund.years) {
        longestFund = {
          schemeCode: code,
          schemeName: s.schemeName,
          years: m.trackRecordYears,
        };
      }
    }
  }

  const avg = (arr: number[]) => (arr.length > 0 ? arr.reduce((a, b) => a + b, 0) / arr.length : null);

  return {
    avg3YCagr: avg(vals3Y),
    avg5YCagr: avg(vals5Y),
    count3Y: vals3Y.length,
    count5Y: vals5Y.length,
    top3YFund,
    longestFund,
    avgConsistency3YPosPct: avg(cons3Y),
    evaluatedCount,
  };
}

export function formatAumCr(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—';
  }
  return `₹${Math.round(value).toLocaleString('en-IN')} Cr`;
}

export function getPlanSchemeCode(
  row: Pick<FundHouseSchemeRow, 'direct' | 'regular'>,
  plan: FundHousePlanFilter
): string | null {
  if (plan === 'Direct') return row.direct?.schemeCode ?? null;
  return row.regular?.schemeCode ?? null;
}

export function getQuartileMeta(q: 1 | 2 | 3 | 4 | null | undefined): {
  label: string;
  dotColor: string;
  textClass: string;
} {
  switch (q) {
    case 1:
      return { label: 'Top quarter', dotColor: '#193d35', textClass: 'text-forest font-medium' };
    case 2:
      return { label: '2nd quarter', dotColor: '#4a7c6f', textClass: 'text-[#316358] font-medium' };
    case 3:
      return { label: '3rd quarter', dotColor: '#d99a55', textClass: 'text-[#9c6524] font-medium' };
    case 4:
      return { label: 'Bottom quarter', dotColor: '#b91c1c', textClass: 'text-red-700 font-medium' };
    default:
      return { label: '—', dotColor: 'transparent', textClass: 'text-muted' };
  }
}
