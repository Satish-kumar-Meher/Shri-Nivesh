export interface NavDataPoint {
  date: string; // Strictly ISO YYYY-MM-DD, sorted ascending
  nav: number;
}

export interface TrailingReturnRow {
  period: '1M' | '3M' | '6M' | 'YTD' | '1Y' | '3Y' | '5Y' | '10Y' | 'ALL';
  label: string;
  startDate: string | null;
  endDate: string | null;
  startNav: number | null;
  endNav: number | null;
  absoluteReturnPct: number | null;
  cagrPct: number | null;
  isAnnualized: boolean;
}

export interface CalendarYearReturn {
  year: number;
  startDate: string;
  endDate: string;
  returnPct: number;
}

export interface HistoricalLumpsumResult {
  investedAmount: number;
  purchaseDate: string;
  purchaseNav: number;
  units: number;
  valuationDate: string;
  valuationNav: number;
  currentValue: number;
  gain: number;
  absoluteReturnPct: number;
  cagrPct: number | null;
  daysHeld: number;
}

export interface SipSeriesPoint {
  date: string;
  invested: number;
  value: number;
}

export interface HistoricalSipResult {
  installments: number;
  totalInvested: number;
  totalUnits: number;
  startDate: string;
  endDate: string;
  currentValue: number;
  gain: number;
  absoluteReturnPct: number;
  xirrPct: number | null;
  series: SipSeriesPoint[];
}

export interface DrawdownPoint {
  date: string;
  drawdownPct: number;
  nav: number;
  peakNav: number;
}

export interface NavRiskMetrics {
  observationDays: number;
  annualizedVolatilityPct: number | null;
  maxDrawdownPct: number | null;
  maxDrawdownPeakDate: string | null;
  maxDrawdownTroughDate: string | null;
  recoveredDate: string | null;
  drawdownSeries: DrawdownPoint[];
}

const MS_PER_DAY = 86_400_000;

export function isoToUtcMs(iso: string): number {
  const [y, m, d] = iso.split('-').map((n) => Number.parseInt(n, 10));
  return Date.UTC(y, m - 1, d);
}

export function diffDaysIso(startIso: string, endIso: string): number {
  return Math.round((isoToUtcMs(endIso) - isoToUtcMs(startIso)) / MS_PER_DAY);
}

export function shiftIsoDate(
  iso: string,
  delta: { years?: number; months?: number }
): string {
  const [y, m, d] = iso.split('-').map((n) => Number.parseInt(n, 10));
  const targetYear = y + (delta.years ?? 0);
  const targetMonthIndex = m - 1 + (delta.months ?? 0);
  const normalized = new Date(Date.UTC(targetYear, targetMonthIndex, 1));
  const lastDayOfTargetMonth = new Date(
    Date.UTC(normalized.getUTCFullYear(), normalized.getUTCMonth() + 1, 0)
  ).getUTCDate();
  const safeDay = Math.min(d, lastDayOfTargetMonth);
  const yy = normalized.getUTCFullYear();
  const mm = String(normalized.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(safeDay).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

/**
 * Binary search: finds last NAV point with date <= targetIso.
 */
export function findNavOnOrBefore(points: NavDataPoint[], targetIso: string): NavDataPoint | null {
  if (points.length === 0) return null;
  let lo = 0;
  let hi = points.length - 1;
  let best = -1;

  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (points[mid].date <= targetIso) {
      best = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }

  return best >= 0 ? points[best] : null;
}

/**
 * Binary search: finds first NAV point with date >= targetIso.
 */
export function findNavOnOrAfter(points: NavDataPoint[], targetIso: string): NavDataPoint | null {
  if (points.length === 0) return null;
  let lo = 0;
  let hi = points.length - 1;
  let best = -1;

  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (points[mid].date >= targetIso) {
      best = mid;
      hi = mid - 1;
    } else {
      lo = mid + 1;
    }
  }

  return best >= 0 ? points[best] : null;
}

export function calculateAbsoluteReturn(startNav: number, endNav: number): number | null {
  if (!Number.isFinite(startNav) || !Number.isFinite(endNav) || startNav <= 0 || endNav <= 0) {
    return null;
  }
  return ((endNav / startNav) - 1) * 100;
}

export function calculateCagr(
  startNav: number,
  endNav: number,
  startIso: string,
  endIso: string
): number | null {
  if (!Number.isFinite(startNav) || !Number.isFinite(endNav) || startNav <= 0 || endNav <= 0) {
    return null;
  }
  const days = diffDaysIso(startIso, endIso);
  if (days < 1) return null;
  const years = days / 365.25;
  return (Math.pow(endNav / startNav, 1 / years) - 1) * 100;
}

export function filterPointsByRange(
  points: NavDataPoint[],
  range: '1M' | '3M' | '6M' | 'YTD' | '1Y' | '3Y' | '5Y' | '10Y' | 'ALL'
): NavDataPoint[] {
  if (points.length === 0 || range === 'ALL') return points;
  const latest = points[points.length - 1].date;
  let cutoff: string;

  switch (range) {
    case '1M':
      cutoff = shiftIsoDate(latest, { months: -1 });
      break;
    case '3M':
      cutoff = shiftIsoDate(latest, { months: -3 });
      break;
    case '6M':
      cutoff = shiftIsoDate(latest, { months: -6 });
      break;
    case 'YTD':
      cutoff = `${latest.slice(0, 4)}-01-01`;
      break;
    case '1Y':
      cutoff = shiftIsoDate(latest, { years: -1 });
      break;
    case '3Y':
      cutoff = shiftIsoDate(latest, { years: -3 });
      break;
    case '5Y':
      cutoff = shiftIsoDate(latest, { years: -5 });
      break;
    case '10Y':
      cutoff = shiftIsoDate(latest, { years: -10 });
      break;
  }

  const startPoint = findNavOnOrBefore(points, cutoff) ?? findNavOnOrAfter(points, cutoff);
  if (!startPoint) return points;
  return points.filter((p) => p.date >= startPoint.date);
}

export function calculateTrailingReturns(points: NavDataPoint[]): TrailingReturnRow[] {
  const configs: {
    period: TrailingReturnRow['period'];
    label: string;
    delta?: { years?: number; months?: number };
    isYtd?: boolean;
    isAll?: boolean;
    annualize: boolean;
  }[] = [
    { period: '1M', label: '1 Month', delta: { months: -1 }, annualize: false },
    { period: '3M', label: '3 Months', delta: { months: -3 }, annualize: false },
    { period: '6M', label: '6 Months', delta: { months: -6 }, annualize: false },
    { period: 'YTD', label: 'Year to Date', isYtd: true, annualize: false },
    { period: '1Y', label: '1 Year', delta: { years: -1 }, annualize: true },
    { period: '3Y', label: '3 Years', delta: { years: -3 }, annualize: true },
    { period: '5Y', label: '5 Years', delta: { years: -5 }, annualize: true },
    { period: '10Y', label: '10 Years', delta: { years: -10 }, annualize: true },
    { period: 'ALL', label: 'Since Inception', isAll: true, annualize: true },
  ];

  if (points.length < 2) {
    return configs.map((c) => ({
      period: c.period,
      label: c.label,
      startDate: null,
      endDate: null,
      startNav: null,
      endNav: null,
      absoluteReturnPct: null,
      cagrPct: null,
      isAnnualized: c.annualize,
    }));
  }

  const latest = points[points.length - 1];
  const inception = points[0];

  return configs.map((cfg) => {
    let startPoint: NavDataPoint | null = null;

    if (cfg.isAll) {
      startPoint = inception;
    } else if (cfg.isYtd) {
      const ytdAnchor = `${latest.date.slice(0, 4)}-01-01`;
      startPoint = findNavOnOrBefore(points, `${Number(latest.date.slice(0, 4)) - 1}-12-31`)
        ?? findNavOnOrAfter(points, ytdAnchor);
    } else if (cfg.delta) {
      const target = shiftIsoDate(latest.date, cfg.delta);
      // Only return a period if scheme history actually existed on/before target (within 10-day holiday slack)
      const before = findNavOnOrBefore(points, target);
      if (before) {
        startPoint = before;
      } else {
        const after = findNavOnOrAfter(points, target);
        if (after && diffDaysIso(target, after.date) <= 10) {
          startPoint = after;
        }
      }
    }

    if (!startPoint || startPoint.date >= latest.date) {
      return {
        period: cfg.period,
        label: cfg.label,
        startDate: null,
        endDate: null,
        startNav: null,
        endNav: null,
        absoluteReturnPct: null,
        cagrPct: null,
        isAnnualized: cfg.annualize,
      };
    }

    const abs = calculateAbsoluteReturn(startPoint.nav, latest.nav);
    const cagr =
      cfg.annualize && diffDaysIso(startPoint.date, latest.date) >= 360
        ? calculateCagr(startPoint.nav, latest.nav, startPoint.date, latest.date)
        : null;

    return {
      period: cfg.period,
      label: cfg.label,
      startDate: startPoint.date,
      endDate: latest.date,
      startNav: startPoint.nav,
      endNav: latest.nav,
      absoluteReturnPct: abs,
      cagrPct: cagr,
      isAnnualized: cfg.annualize,
    };
  });
}

export function calculateCalendarYearReturns(
  points: NavDataPoint[],
  maxYears = 10
): CalendarYearReturn[] {
  if (points.length < 2) return [];

  const yearBuckets = new Map<number, { first: NavDataPoint; last: NavDataPoint }>();
  for (const pt of points) {
    const year = Number.parseInt(pt.date.slice(0, 4), 10);
    const existing = yearBuckets.get(year);
    if (!existing) {
      yearBuckets.set(year, { first: pt, last: pt });
    } else {
      existing.last = pt;
    }
  }

  const years = Array.from(yearBuckets.keys()).sort((a, b) => a - b);
  const results: CalendarYearReturn[] = [];

  for (let i = 0; i < years.length; i += 1) {
    const year = years[i];
    const bucket = yearBuckets.get(year);
    if (!bucket) continue;

    // Prefer prior year-end NAV for complete annual return; fallback to first point of year
    const prevBucket = i > 0 ? yearBuckets.get(years[i - 1]) : undefined;
    const startPt = prevBucket ? prevBucket.last : bucket.first;
    const endPt = bucket.last;

    if (startPt.date === endPt.date) continue;
    const ret = calculateAbsoluteReturn(startPt.nav, endPt.nav);
    if (ret === null) continue;

    results.push({
      year,
      startDate: startPt.date,
      endDate: endPt.date,
      returnPct: ret,
    });
  }

  return results.slice(-maxYears);
}

export function calculateHistoricalLumpsum(
  points: NavDataPoint[],
  amount: number,
  startIso: string,
  endIso?: string
): HistoricalLumpsumResult | null {
  if (points.length < 2 || !Number.isFinite(amount) || amount <= 0) return null;

  const purchase = findNavOnOrAfter(points, startIso);
  const valuationTarget = endIso ?? points[points.length - 1].date;
  const valuation = findNavOnOrBefore(points, valuationTarget);

  if (!purchase || !valuation || purchase.date >= valuation.date) {
    return null;
  }

  const units = amount / purchase.nav;
  const currentValue = units * valuation.nav;
  const gain = currentValue - amount;
  const absoluteReturnPct = ((currentValue / amount) - 1) * 100;
  const daysHeld = diffDaysIso(purchase.date, valuation.date);
  const cagrPct = daysHeld >= 1 ? calculateCagr(purchase.nav, valuation.nav, purchase.date, valuation.date) : null;

  return {
    investedAmount: amount,
    purchaseDate: purchase.date,
    purchaseNav: purchase.nav,
    units,
    valuationDate: valuation.date,
    valuationNav: valuation.nav,
    currentValue,
    gain,
    absoluteReturnPct,
    cagrPct,
    daysHeld,
  };
}

export interface CashFlow {
  date: string; // ISO YYYY-MM-DD
  amount: number; // Negative = outflow, Positive = inflow
}

/**
 * Computes annualized XIRR using bracketed bisection on Actual/365.25 day count.
 * Guaranteed not to diverge or produce silent NaNs.
 */
export function calculateXirr(flows: CashFlow[]): number | null {
  if (flows.length < 2) return null;
  const hasPos = flows.some((f) => f.amount > 0);
  const hasNeg = flows.some((f) => f.amount < 0);
  if (!hasPos || !hasNeg) return null;

  const sorted = [...flows].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const t0 = isoToUtcMs(sorted[0].date);
  const daysList = sorted.map((f) => (isoToUtcMs(f.date) - t0) / MS_PER_DAY);
  if (daysList[daysList.length - 1] < 1) return null;

  const npv = (rate: number): number => {
    let sum = 0;
    for (let i = 0; i < sorted.length; i += 1) {
      sum += sorted[i].amount / Math.pow(1 + rate, daysList[i] / 365.25);
    }
    return sum;
  };

  let lo = -0.95;
  let hi = 5.0;
  let fLo = npv(lo);
  let fHi = npv(hi);

  // Expand upper bracket if needed
  let expansions = 0;
  while (fLo * fHi > 0 && expansions < 6) {
    hi *= 2;
    fHi = npv(hi);
    expansions += 1;
  }

  if (!Number.isFinite(fLo) || !Number.isFinite(fHi) || fLo * fHi > 0) {
    return null;
  }

  for (let iter = 0; iter < 100; iter += 1) {
    const mid = (lo + hi) / 2;
    const fMid = npv(mid);
    if (!Number.isFinite(fMid)) return null;
    if (Math.abs(fMid) < 1e-6 || Math.abs(hi - lo) < 1e-8) {
      return mid * 100;
    }
    if (fLo * fMid <= 0) {
      hi = mid;
      fHi = fMid;
    } else {
      lo = mid;
      fLo = fMid;
    }
  }

  return ((lo + hi) / 2) * 100;
}

/**
 * Simulates a real historical monthly SIP purchasing actual NAV units on each installment date
 * (snapping forward to the next available business-day NAV for weekends/holidays).
 */
export function calculateHistoricalSip(
  points: NavDataPoint[],
  monthlyAmount: number,
  startIso: string,
  endIso?: string,
  sipDay = 1
): HistoricalSipResult | null {
  if (points.length < 2 || !Number.isFinite(monthlyAmount) || monthlyAmount <= 0) {
    return null;
  }

  const endDateBound = endIso ?? points[points.length - 1].date;
  const endValuation = findNavOnOrBefore(points, endDateBound);
  if (!endValuation) return null;

  const firstNav = findNavOnOrAfter(points, startIso);
  if (!firstNav || firstNav.date >= endValuation.date) return null;

  const safeDay = Math.min(28, Math.max(1, Math.round(sipDay)));
  let [year, month] = firstNav.date.split('-').map((n) => Number.parseInt(n, 10));

  let totalUnits = 0;
  let totalInvested = 0;
  let installments = 0;
  let firstPurchaseDate: string | null = null;
  const flows: CashFlow[] = [];
  const series: SipSeriesPoint[] = [];

  for (let guard = 0; guard < 600; guard += 1) {
    const scheduledIso = `${year}-${String(month).padStart(2, '0')}-${String(safeDay).padStart(2, '0')}`;
    if (scheduledIso > endValuation.date) break;

    if (scheduledIso >= startIso) {
      const navPt = findNavOnOrAfter(points, scheduledIso);
      if (navPt && navPt.date <= endValuation.date) {
        const unitsBought = monthlyAmount / navPt.nav;
        totalUnits += unitsBought;
        totalInvested += monthlyAmount;
        installments += 1;
        if (!firstPurchaseDate) firstPurchaseDate = navPt.date;
        flows.push({ date: navPt.date, amount: -monthlyAmount });
        series.push({
          date: navPt.date,
          invested: Math.round(totalInvested),
          value: Math.round(totalUnits * navPt.nav),
        });
      }
    }

    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }

  if (installments === 0 || !firstPurchaseDate) return null;

  const currentValue = totalUnits * endValuation.nav;
  const gain = currentValue - totalInvested;
  const absoluteReturnPct = ((currentValue / totalInvested) - 1) * 100;
  flows.push({ date: endValuation.date, amount: currentValue });
  const xirrPct = diffDaysIso(firstPurchaseDate, endValuation.date) >= 30 ? calculateXirr(flows) : null;

  return {
    installments,
    totalInvested,
    totalUnits,
    startDate: firstPurchaseDate,
    endDate: endValuation.date,
    currentValue,
    gain,
    absoluteReturnPct,
    xirrPct,
    series,
  };
}

export function calculateNavRiskMetrics(points: NavDataPoint[]): NavRiskMetrics {
  if (points.length < 2) {
    return {
      observationDays: points.length,
      annualizedVolatilityPct: null,
      maxDrawdownPct: null,
      maxDrawdownPeakDate: null,
      maxDrawdownTroughDate: null,
      recoveredDate: null,
      drawdownSeries: [],
    };
  }

  let peakNav = points[0].nav;
  let peakDate = points[0].date;
  let maxDrawdown = 0;
  let maxDdPeakDate: string | null = null;
  let maxDdTroughDate: string | null = null;

  const dailyReturns: number[] = [];
  const drawdownSeries: DrawdownPoint[] = [];

  for (let i = 0; i < points.length; i += 1) {
    const pt = points[i];
    if (i > 0) {
      const prev = points[i - 1].nav;
      if (prev > 0) {
        dailyReturns.push(pt.nav / prev - 1);
      }
    }

    if (pt.nav > peakNav) {
      peakNav = pt.nav;
      peakDate = pt.date;
    }
    const ddPct = peakNav > 0 ? ((pt.nav / peakNav) - 1) * 100 : 0;
    drawdownSeries.push({
      date: pt.date,
      drawdownPct: Number(ddPct.toFixed(2)),
      nav: pt.nav,
      peakNav,
    });

    if (ddPct < maxDrawdown) {
      maxDrawdown = ddPct;
      maxDdPeakDate = peakDate;
      maxDdTroughDate = pt.date;
    }
  }

  let recoveredDate: string | null = null;
  if (maxDdPeakDate && maxDdTroughDate) {
    const peakPoint = points.find((p) => p.date === maxDdPeakDate);
    if (peakPoint) {
      const rec = points.find((p) => p.date > maxDdTroughDate && p.nav >= peakPoint.nav);
      recoveredDate = rec?.date ?? null;
    }
  }

  let annualizedVolatilityPct: number | null = null;
  if (dailyReturns.length >= 20) {
    const mean = dailyReturns.reduce((a, b) => a + b, 0) / dailyReturns.length;
    const variance =
      dailyReturns.reduce((sum, r) => sum + Math.pow(r - mean, 2), 0) / (dailyReturns.length - 1);
    annualizedVolatilityPct = Math.sqrt(variance) * Math.sqrt(252) * 100;
  }

  return {
    observationDays: points.length,
    annualizedVolatilityPct,
    maxDrawdownPct: maxDrawdown,
    maxDrawdownPeakDate: maxDdPeakDate,
    maxDrawdownTroughDate: maxDdTroughDate,
    recoveredDate,
    drawdownSeries,
  };
}
