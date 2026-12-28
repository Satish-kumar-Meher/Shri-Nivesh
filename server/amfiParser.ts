export type PlanType = 'Direct' | 'Regular' | 'Unknown';
export type OptionType = 'Growth' | 'IDCW' | 'Bonus' | 'Unknown';
export type AssetClass =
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
  assetClass: AssetClass;
  plan: PlanType;
  option: OptionType;
  isinGrowth: string | null;
  isinDivReinvestment: string | null;
  latestNav: number | null;
  latestNavDate: string | null; // ISO YYYY-MM-DD
  source: 'AMFI_OFFICIAL' | 'MFAPI';
}

export interface NavPoint {
  date: string; // ISO YYYY-MM-DD
  nav: number;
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

/**
 * Strictly converts AMFI ("11-Dec-2026"), MFapi ("10-12-2026"), or ISO ("2026-12-10")
 * date strings to canonical YYYY-MM-DD without locale month/day flipping.
 */
export function parseToIsoDate(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();

  // ISO YYYY-MM-DD
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
  if (isoMatch) {
    const y = Number(isoMatch[1]);
    const m = Number(isoMatch[2]);
    const d = Number(isoMatch[3]);
    if (isValidCalendarDate(y, m, d)) {
      return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
    }
    return null;
  }

  // MFapi DD-MM-YYYY
  const dmyMatch = /^(\d{2})-(\d{2})-(\d{4})$/.exec(trimmed);
  if (dmyMatch) {
    const d = Number(dmyMatch[1]);
    const m = Number(dmyMatch[2]);
    const y = Number(dmyMatch[3]);
    if (isValidCalendarDate(y, m, d)) {
      return `${dmyMatch[3]}-${dmyMatch[2]}-${dmyMatch[1]}`;
    }
    return null;
  }

  // AMFI DD-MMM-YYYY
  const textMatch = /^(\d{2})-([A-Za-z]{3})-(\d{4})$/.exec(trimmed);
  if (textMatch) {
    const monthStr = MONTH_MAP[textMatch[2].toLowerCase()];
    if (!monthStr) return null;
    const d = Number(textMatch[1]);
    const m = Number(monthStr);
    const y = Number(textMatch[3]);
    if (isValidCalendarDate(y, m, d)) {
      return `${textMatch[3]}-${monthStr}-${textMatch[1]}`;
    }
    return null;
  }

  return null;
}

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (year < 1990 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

export function normalizePlan(rawPlan: string, fallbackName = ''): PlanType {
  const combined = `${rawPlan} ${fallbackName}`.toLowerCase();
  if (combined.includes('direct')) return 'Direct';
  if (combined.includes('regular') || combined.includes('retail') || combined.includes('institutional')) {
    return 'Regular';
  }
  return 'Unknown';
}

export function normalizeOption(rawOption: string, fallbackName = ''): OptionType {
  const combined = `${rawOption} ${fallbackName}`.toLowerCase();
  if (combined.includes('growth')) return 'Growth';
  if (combined.includes('idcw') || combined.includes('dividend') || combined.includes('payout')) {
    return 'IDCW';
  }
  if (combined.includes('bonus')) return 'Bonus';
  return 'Unknown';
}

export function classifyAssetAndSubCategory(
  schemeCategory: string,
  schemeName: string
): { assetClass: AssetClass; subCategory: string } {
  const catLower = schemeCategory.toLowerCase();
  const nameLower = schemeName.toLowerCase();

  let subCategory = schemeCategory.trim() || 'Other';
  const dashIdx = subCategory.indexOf(' - ');
  if (dashIdx >= 0) {
    subCategory = subCategory.slice(dashIdx + 3).trim();
  } else {
    subCategory = subCategory
      .replace(/^open ended schemes\s*\(/i, '')
      .replace(/^close ended schemes\s*\(/i, '')
      .replace(/\)\s*$/, '')
      .trim();
  }
  if (!subCategory) subCategory = 'Uncategorised';

  if (
    catLower.includes('index fund') ||
    catLower.includes('etf') ||
    nameLower.includes('index fund') ||
    nameLower.includes(' etf')
  ) {
    if (catLower.includes('gold') || catLower.includes('silver') || nameLower.includes('gold') || nameLower.includes('silver')) {
      return { assetClass: 'Commodities', subCategory };
    }
    return { assetClass: 'Index & ETF', subCategory };
  }

  if (catLower.includes('gold') || catLower.includes('silver') || catLower.includes('commodit')) {
    return { assetClass: 'Commodities', subCategory };
  }
  if (catLower.includes('solution') || catLower.includes('children') || catLower.includes('retirement')) {
    return { assetClass: 'Solution-Oriented', subCategory };
  }
  if (catLower.includes('hybrid') || catLower.includes('arbitrage') || catLower.includes('balanced') || catLower.includes('multi asset')) {
    return { assetClass: 'Hybrid', subCategory };
  }
  if (catLower.includes('debt') || catLower.includes('liquid') || catLower.includes('gilt') || catLower.includes('money market') || catLower.includes('overnight') || catLower.includes('bond')) {
    return { assetClass: 'Debt', subCategory };
  }
  if (catLower.includes('equity') || catLower.includes('elss') || catLower.includes('flexi cap') || catLower.includes('large cap') || catLower.includes('mid cap') || catLower.includes('small cap')) {
    return { assetClass: 'Equity', subCategory };
  }

  return { assetClass: 'Other', subCategory };
}

function buildDisplayFullName(baseName: string, plan: string, option: string): string {
  const parts = [baseName.trim()];
  const lowerBase = baseName.toLowerCase();
  if (plan && !lowerBase.includes(plan.toLowerCase())) {
    parts.push(plan.trim());
  }
  if (option && !lowerBase.includes(option.toLowerCase())) {
    parts.push(option.trim());
  }
  return parts.join(' - ');
}

/**
 * Parses official AMFI semicolon-delimited NAVAll.txt feed.
 * Handles header lines, blank lines, category markers, AMC headers, and N.A. NAVs.
 */
export function parseAmfiNavAllText(text: string): {
  schemes: DirectoryScheme[];
  latestDate: string | null;
  droppedRows: number;
} {
  const lines = text.split(/\r?\n/);
  const schemes: DirectoryScheme[] = [];
  let currentType = 'Open Ended Schemes';
  let currentCategory = 'Other';
  let currentFundHouse = 'Unknown AMC';
  let latestDate: string | null = null;
  let droppedRows = 0;
  const dateCounts = new Map<string, number>();

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    // Skip header row
    if (line.startsWith('Scheme Code;')) continue;

    if (!line.includes(';')) {
      // Category header: e.g., "Open Ended Schemes(Equity Scheme - Flexi Cap Fund)"
      const catMatch = /^([^(]+)\((.+)\)\s*$/.exec(line);
      if (catMatch && /schemes/i.test(catMatch[1])) {
        currentType = catMatch[1].trim();
        currentCategory = catMatch[2].trim();
      } else {
        currentFundHouse = line;
      }
      continue;
    }

    const cols = line.split(';').map((c) => c.trim());
    // Support both new 8-column format (with Plan & Option) and legacy 6-column format
    let schemeCode = '';
    let isinGrowth: string | null = null;
    let isinDivReinvestment: string | null = null;
    let schemeName = '';
    let rawPlan = '';
    let rawOption = '';
    let rawNav = '';
    let rawDate = '';

    if (cols.length >= 8) {
      schemeCode = cols[0] ?? '';
      isinGrowth = cols[1] && cols[1] !== '-' ? cols[1] : null;
      isinDivReinvestment = cols[2] && cols[2] !== '-' ? cols[2] : null;
      schemeName = cols[3] ?? '';
      rawPlan = cols[4] ?? '';
      rawOption = cols[5] ?? '';
      rawNav = cols[6] ?? '';
      rawDate = cols[7] ?? '';
    } else if (cols.length >= 6) {
      schemeCode = cols[0] ?? '';
      isinGrowth = cols[1] && cols[1] !== '-' ? cols[1] : null;
      isinDivReinvestment = cols[2] && cols[2] !== '-' ? cols[2] : null;
      schemeName = cols[3] ?? '';
      rawNav = cols[4] ?? '';
      rawDate = cols[5] ?? '';
    } else {
      droppedRows += 1;
      continue;
    }

    if (!/^\d{4,8}$/.test(schemeCode) || !schemeName) {
      droppedRows += 1;
      continue;
    }

    const numericNav = Number.parseFloat(rawNav);
    const latestNav = Number.isFinite(numericNav) && numericNav > 0 ? numericNav : null;
    const isoDate = parseToIsoDate(rawDate);

    if (isoDate && latestNav !== null) {
      dateCounts.set(isoDate, (dateCounts.get(isoDate) ?? 0) + 1);
    }

    const plan = normalizePlan(rawPlan, schemeName);
    const option = normalizeOption(rawOption, schemeName);
    const { assetClass, subCategory } = classifyAssetAndSubCategory(currentCategory, schemeName);
    const fullName =
      cols.length >= 8 ? buildDisplayFullName(schemeName, rawPlan, rawOption) : schemeName;

    schemes.push({
      schemeCode,
      schemeName,
      fullName,
      fundHouse: currentFundHouse,
      schemeType: currentType,
      schemeCategory: currentCategory,
      subCategory,
      assetClass,
      plan,
      option,
      isinGrowth,
      isinDivReinvestment,
      latestNav,
      latestNavDate: isoDate,
      source: 'AMFI_OFFICIAL',
    });
  }

  // Pick the most recent modal date (ignoring rare outlier/typo dates) so "As of" stays trustworthy
  if (dateCounts.size > 0) {
    let bestCount = 0;
    for (const [date, count] of dateCounts.entries()) {
      if (count > bestCount || (count === bestCount && (!latestDate || date > latestDate))) {
        bestCount = count;
        latestDate = date;
      }
    }
  }

  return { schemes, latestDate, droppedRows };
}

/**
 * Normalizes MFapi historical NAV rows (descending DD-MM-YYYY) into strictly
 * ascending, deduplicated, positive finite NavPoint[] array.
 */
export function normalizeMfapiNavSeries(rawData: unknown): {
  points: NavPoint[];
  droppedRows: number;
} {
  if (!Array.isArray(rawData)) {
    return { points: [], droppedRows: 0 };
  }

  const byDate = new Map<string, number>();
  let droppedRows = 0;

  for (const row of rawData) {
    if (!row || typeof row !== 'object') {
      droppedRows += 1;
      continue;
    }
    const rec = row as { date?: unknown; nav?: unknown };
    const iso = parseToIsoDate(typeof rec.date === 'string' ? rec.date : null);
    const navVal = typeof rec.nav === 'string' || typeof rec.nav === 'number'
      ? Number.parseFloat(String(rec.nav))
      : Number.NaN;

    if (!iso || !Number.isFinite(navVal) || navVal <= 0) {
      droppedRows += 1;
      continue;
    }

    // Deduplicate keeping first valid or latest encountered
    if (!byDate.has(iso)) {
      byDate.set(iso, navVal);
    }
  }

  const points: NavPoint[] = Array.from(byDate.entries())
    .map(([date, nav]) => ({ date, nav }))
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

  return { points, droppedRows };
}
