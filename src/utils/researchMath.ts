import {
  calculateAbsoluteReturn,
  calculateCagr,
  calculateNavRiskMetrics,
  calculateXirr,
  diffDaysIso,
  findNavOnOrAfter,
  findNavOnOrBefore,
  shiftIsoDate,
  type CashFlow,
  type NavDataPoint,
} from './mfReturns.js';

export interface NamedNavSeries {
  schemeCode: string;
  label: string;
  points: NavDataPoint[];
}

export interface AlignedComparisonPoint {
  date: string;
  [schemeCode: string]: string | number;
}

export interface ComparisonSummary {
  schemeCode: string;
  label: string;
  startDate: string;
  endDate: string;
  startNav: number;
  endNav: number;
  endingValue: number;
  absoluteReturnPct: number | null;
  cagrPct: number | null;
  volatilityPct: number | null;
  maxDrawdownPct: number | null;
  sipValue: number | null;
  sipXirrPct: number | null;
}

export interface YearlyComparisonRow {
  year: number;
  values: Record<string, number | null>;
}

export interface ComparisonResult {
  commonStartDate: string;
  commonEndDate: string;
  chartSeries: AlignedComparisonPoint[];
  summaries: ComparisonSummary[];
  yearlyReturns: YearlyComparisonRow[];
  daysSpan: number;
}

/**
 * Aligns 1..4 schemes onto their shared overlapping date window using
 * forward-filled business-day NAVs (never extrapolating before a scheme's inception).
 */
export function buildComparisonAnalysis(
  schemes: NamedNavSeries[],
  startingAmount = 10000,
  requestedStartIso?: string,
  requestedEndIso?: string,
  monthlySipAmount = 5000
): ComparisonResult | null {
  const valid = schemes.filter((s) => s.points.length >= 2);
  if (valid.length === 0 || !Number.isFinite(startingAmount) || startingAmount <= 0) {
    return null;
  }

  let latestInception = valid[0].points[0].date;
  let earliestEnd = valid[0].points[valid[0].points.length - 1].date;
  for (const s of valid) {
    const first = s.points[0].date;
    const last = s.points[s.points.length - 1].date;
    if (first > latestInception) latestInception = first;
    if (last < earliestEnd) earliestEnd = last;
  }

  const commonStartTarget =
    requestedStartIso && requestedStartIso > latestInception
      ? requestedStartIso
      : latestInception;
  const commonEndTarget =
    requestedEndIso && requestedEndIso < earliestEnd ? requestedEndIso : earliestEnd;

  if (commonStartTarget >= commonEndTarget) return null;

  // Resolve exact start/end NAV points inside common window
  const startPoints = valid.map((s) => findNavOnOrAfter(s.points, commonStartTarget));
  const endPoints = valid.map((s) => findNavOnOrBefore(s.points, commonEndTarget));
  if (startPoints.some((p) => !p) || endPoints.some((p) => !p)) return null;

  const actualStartDate = startPoints
    .map((p) => p!.date)
    .reduce((a, b) => (a > b ? a : b));
  const actualEndDate = endPoints
    .map((p) => p!.date)
    .reduce((a, b) => (a < b ? a : b));

  if (actualStartDate >= actualEndDate) return null;

  // Build sorted union of dates inside [actualStartDate, actualEndDate]
  const dateSet = new Set<string>();
  for (const s of valid) {
    for (const pt of s.points) {
      if (pt.date >= actualStartDate && pt.date <= actualEndDate) {
        dateSet.add(pt.date);
      }
    }
  }
  const allDates = Array.from(dateSet).sort();
  const sampleStep = Math.max(1, Math.floor(allDates.length / 260));
  const sampledDates = allDates.filter(
    (_, idx) => idx % sampleStep === 0 || idx === allDates.length - 1
  );

  // Compute starting NAVs on actualStartDate
  const baseNavs = new Map<string, number>();
  for (const s of valid) {
    const pt = findNavOnOrBefore(s.points, actualStartDate) ?? findNavOnOrAfter(s.points, actualStartDate);
    if (!pt || pt.nav <= 0) return null;
    baseNavs.set(s.schemeCode, pt.nav);
  }

  const chartSeries: AlignedComparisonPoint[] = sampledDates.map((date) => {
    const row: AlignedComparisonPoint = { date };
    for (const s of valid) {
      const pt = findNavOnOrBefore(s.points, date);
      const base = baseNavs.get(s.schemeCode) ?? 1;
      if (pt) {
        row[s.schemeCode] = Number(((startingAmount * pt.nav) / base).toFixed(2));
      }
    }
    return row;
  });

  const daysSpan = diffDaysIso(actualStartDate, actualEndDate);

  const summaries: ComparisonSummary[] = valid.map((s) => {
    const windowPts = s.points.filter((p) => p.date >= actualStartDate && p.date <= actualEndDate);
    const sPt = findNavOnOrBefore(s.points, actualStartDate) ?? windowPts[0];
    const ePt = findNavOnOrBefore(s.points, actualEndDate) ?? windowPts[windowPts.length - 1];
    const risk = calculateNavRiskMetrics(windowPts);
    const sip =
      monthlySipAmount > 0
        ? calculateDetailedSipBacktest(windowPts, monthlySipAmount, actualStartDate, actualEndDate, 5, 'monthly', 0)
        : null;

    return {
      schemeCode: s.schemeCode,
      label: s.label,
      startDate: sPt.date,
      endDate: ePt.date,
      startNav: sPt.nav,
      endNav: ePt.nav,
      endingValue: (startingAmount * ePt.nav) / sPt.nav,
      absoluteReturnPct: calculateAbsoluteReturn(sPt.nav, ePt.nav),
      cagrPct: daysSpan >= 360 ? calculateCagr(sPt.nav, ePt.nav, sPt.date, ePt.date) : null,
      volatilityPct: risk.annualizedVolatilityPct,
      maxDrawdownPct: risk.maxDrawdownPct,
      sipValue: sip?.currentValue ?? null,
      sipXirrPct: sip?.xirrPct ?? null,
    };
  });

  // Calendar-year matrix across common window
  const years = new Set<number>();
  const startY = Number.parseInt(actualStartDate.slice(0, 4), 10);
  const endY = Number.parseInt(actualEndDate.slice(0, 4), 10);
  for (let y = startY; y <= endY; y += 1) years.add(y);

  const yearlyReturns: YearlyComparisonRow[] = Array.from(years)
    .sort((a, b) => a - b)
    .map((year) => {
      const values: Record<string, number | null> = {};
      for (const s of valid) {
        const yPts = s.points.filter(
          (p) => p.date >= `${year}-01-01` && p.date <= `${year}-12-31` && p.date <= actualEndDate
        );
        if (yPts.length === 0) {
          values[s.schemeCode] = null;
          continue;
        }
        const prevYearEnd = findNavOnOrBefore(s.points, `${year - 1}-12-31`);
        const startPt =
          prevYearEnd && prevYearEnd.date >= actualStartDate
            ? prevYearEnd
            : yPts[0];
        const endPt = yPts[yPts.length - 1];
        values[s.schemeCode] =
          startPt.date < endPt.date ? calculateAbsoluteReturn(startPt.nav, endPt.nav) : null;
      }
      return { year, values };
    })
    .filter((row) => Object.values(row.values).some((v) => v !== null));

  return {
    commonStartDate: actualStartDate,
    commonEndDate: actualEndDate,
    chartSeries,
    summaries,
    yearlyReturns,
    daysSpan,
  };
}

// ---------------------------------------------------------------------------
// Detailed SIP Backtest (Monthly / Quarterly / Yearly + Step-up + Ledger)
// ---------------------------------------------------------------------------

export type SipFrequency = 'monthly' | 'quarterly' | 'yearly';

export interface SipLedgerRow {
  installment: number;
  scheduledDate: string;
  navDate: string;
  amount: number;
  nav: number;
  units: number;
  cumulativeUnits: number;
  cumulativeInvested: number;
  marketValue: number;
}

export interface DetailedSipResult {
  frequency: SipFrequency;
  annualStepUpPct: number;
  installments: number;
  totalInvested: number;
  totalUnits: number;
  startDate: string;
  endDate: string;
  valuationNav: number;
  currentValue: number;
  gain: number;
  absoluteReturnPct: number;
  xirrPct: number | null;
  worstDrawdownPct: number | null;
  ledger: SipLedgerRow[];
  series: { date: string; invested: number; value: number }[];
}

export function calculateDetailedSipBacktest(
  points: NavDataPoint[],
  initialAmount: number,
  startIso: string,
  endIso?: string,
  sipDay = 5,
  frequency: SipFrequency = 'monthly',
  annualStepUpPct = 0
): DetailedSipResult | null {
  if (points.length < 2 || !Number.isFinite(initialAmount) || initialAmount <= 0) {
    return null;
  }

  const endBound = endIso ?? points[points.length - 1].date;
  const endValuation = findNavOnOrBefore(points, endBound);
  if (!endValuation) return null;

  const firstNav = findNavOnOrAfter(points, startIso);
  if (!firstNav || firstNav.date > endValuation.date) return null;

  const monthStep = frequency === 'quarterly' ? 3 : frequency === 'yearly' ? 12 : 1;
  const safeDay = Math.min(28, Math.max(1, Math.round(sipDay)));
  const safeStepUp = Math.max(0, Math.min(100, Number.isFinite(annualStepUpPct) ? annualStepUpPct : 0));

  let [year, month] = startIso.split('-').map((n) => Number.parseInt(n, 10));
  const startYear = year;
  const startMonth = month;

  let totalUnits = 0;
  let totalInvested = 0;
  let installments = 0;
  let firstPurchaseDate: string | null = null;
  const flows: CashFlow[] = [];
  const ledger: SipLedgerRow[] = [];
  const series: { date: string; invested: number; value: number }[] = [];

  for (let guard = 0; guard < 600; guard += 1) {
    const scheduledIso = `${year}-${String(month).padStart(2, '0')}-${String(safeDay).padStart(2, '0')}`;
    if (scheduledIso > endValuation.date) break;

    if (scheduledIso >= startIso) {
      const navPt = findNavOnOrAfter(points, scheduledIso);
      if (navPt && navPt.date <= endValuation.date) {
        const monthsElapsed = (year - startYear) * 12 + (month - startMonth);
        const completedYears = Math.floor(monthsElapsed / 12);
        const installmentAmount =
          safeStepUp > 0 ? initialAmount * Math.pow(1 + safeStepUp / 100, completedYears) : initialAmount;

        const unitsBought = installmentAmount / navPt.nav;
        totalUnits += unitsBought;
        totalInvested += installmentAmount;
        installments += 1;
        if (!firstPurchaseDate) firstPurchaseDate = navPt.date;

        const marketValue = totalUnits * navPt.nav;
        flows.push({ date: navPt.date, amount: -installmentAmount });
        ledger.push({
          installment: installments,
          scheduledDate: scheduledIso,
          navDate: navPt.date,
          amount: installmentAmount,
          nav: navPt.nav,
          units: unitsBought,
          cumulativeUnits: totalUnits,
          cumulativeInvested: totalInvested,
          marketValue,
        });
        series.push({
          date: navPt.date,
          invested: Math.round(totalInvested),
          value: Math.round(marketValue),
        });
      }
    }

    month += monthStep;
    while (month > 12) {
      month -= 12;
      year += 1;
    }
  }

  if (installments === 0 || !firstPurchaseDate) return null;

  const currentValue = totalUnits * endValuation.nav;
  const gain = currentValue - totalInvested;
  const absoluteReturnPct = ((currentValue / totalInvested) - 1) * 100;
  flows.push({ date: endValuation.date, amount: currentValue });
  const xirrPct =
    diffDaysIso(firstPurchaseDate, endValuation.date) >= 30 ? calculateXirr(flows) : null;

  // Worst unrealized dip against total invested on valuation dates
  let worstDrawdownPct: number | null = null;
  for (const pt of series) {
    if (pt.invested > 0) {
      const dip = ((pt.value / pt.invested) - 1) * 100;
      if (worstDrawdownPct === null || dip < worstDrawdownPct) {
        worstDrawdownPct = dip;
      }
    }
  }

  return {
    frequency,
    annualStepUpPct: safeStepUp,
    installments,
    totalInvested,
    totalUnits,
    startDate: firstPurchaseDate,
    endDate: endValuation.date,
    valuationNav: endValuation.nav,
    currentValue,
    gain,
    absoluteReturnPct,
    xirrPct,
    worstDrawdownPct,
    ledger,
    series,
  };
}

// ---------------------------------------------------------------------------
// Rolling Returns (Overlapping Windows + Distribution Histogram)
// ---------------------------------------------------------------------------

export interface RollingWindowPoint {
  startDate: string;
  endDate: string;
  startNav: number;
  endNav: number;
  cagrPct: number;
}

export interface HistogramBin {
  label: string;
  min: number;
  max: number;
  count: number;
  sharePct: number;
}

export interface RollingReturnsResult {
  windowYears: number;
  observationCount: number;
  meanPct: number;
  medianPct: number;
  minPct: number;
  maxPct: number;
  stdDevPct: number;
  positivePct: number;
  aboveTargetPct: number | null;
  targetPct: number | null;
  bestWindow: RollingWindowPoint;
  worstWindow: RollingWindowPoint;
  timeSeries: { date: string; cagrPct: number; startDate: string }[];
  histogram: HistogramBin[];
}

export function calculateRollingReturns(
  points: NavDataPoint[],
  windowYears: number,
  targetPct: number | null = null,
  startIso?: string,
  endIso?: string
): RollingReturnsResult | null {
  if (!Number.isFinite(windowYears) || windowYears <= 0 || points.length < 2) return null;

  const minDate = startIso && startIso > points[0].date ? startIso : points[0].date;
  const maxDate =
    endIso && endIso < points[points.length - 1].date
      ? endIso
      : points[points.length - 1].date;

  const scoped = points.filter((p) => p.date >= minDate && p.date <= maxDate);
  if (scoped.length < 2) return null;

  const spanDays = diffDaysIso(scoped[0].date, scoped[scoped.length - 1].date);
  if (spanDays < windowYears * 365 - 10) return null;

  // Step through business days using O(log n) binary search on end dates
  const step = scoped.length > 1500 ? Math.max(1, Math.floor(scoped.length / 700)) : 1;
  const windows: RollingWindowPoint[] = [];

  for (let i = 0; i < scoped.length; i += step) {
    const startPt = scoped[i];
    const targetEnd = shiftIsoDate(startPt.date, { years: windowYears });
    if (targetEnd > scoped[scoped.length - 1].date) break;

    const endPt = findNavOnOrAfter(scoped, targetEnd);
    if (!endPt) break;
    // Reject overly distorted holiday gaps (>15 days)
    if (diffDaysIso(targetEnd, endPt.date) > 15) continue;

    const cagr = calculateCagr(startPt.nav, endPt.nav, startPt.date, endPt.date);
    if (cagr === null || !Number.isFinite(cagr)) continue;

    windows.push({
      startDate: startPt.date,
      endDate: endPt.date,
      startNav: startPt.nav,
      endNav: endPt.nav,
      cagrPct: cagr,
    });
  }

  if (windows.length === 0) return null;

  const values = windows.map((w) => w.cagrPct).sort((a, b) => a - b);
  const n = values.length;
  const meanPct = values.reduce((a, b) => a + b, 0) / n;
  const medianPct =
    n % 2 === 1 ? values[(n - 1) / 2] : (values[n / 2 - 1] + values[n / 2]) / 2;
  const variance =
    n > 1 ? values.reduce((sum, v) => sum + Math.pow(v - meanPct, 2), 0) / (n - 1) : 0;
  const stdDevPct = Math.sqrt(variance);

  let bestWindow = windows[0];
  let worstWindow = windows[0];
  let positiveCount = 0;
  let aboveTargetCount = 0;

  for (const w of windows) {
    if (w.cagrPct > bestWindow.cagrPct) bestWindow = w;
    if (w.cagrPct < worstWindow.cagrPct) worstWindow = w;
    if (w.cagrPct > 0) positiveCount += 1;
    if (targetPct !== null && w.cagrPct >= targetPct) aboveTargetCount += 1;
  }

  // Standard investor-friendly buckets
  const bucketEdges: { label: string; min: number; max: number }[] = [
    { label: '< 0%', min: -Infinity, max: 0 },
    { label: '0–5%', min: 0, max: 5 },
    { label: '5–10%', min: 5, max: 10 },
    { label: '10–15%', min: 10, max: 15 },
    { label: '15–20%', min: 15, max: 20 },
    { label: '20–30%', min: 20, max: 30 },
    { label: '30%+', min: 30, max: Infinity },
  ];

  const histogram: HistogramBin[] = bucketEdges.map((edge) => {
    const count = values.filter((v) => v >= edge.min && v < edge.max).length;
    return {
      label: edge.label,
      min: edge.min,
      max: edge.max,
      count,
      sharePct: (count / n) * 100,
    };
  });

  const tsStep = Math.max(1, Math.floor(windows.length / 260));
  const timeSeries = windows
    .filter((_, idx) => idx % tsStep === 0 || idx === windows.length - 1)
    .map((w) => ({
      date: w.endDate,
      startDate: w.startDate,
      cagrPct: Number(w.cagrPct.toFixed(2)),
    }));

  return {
    windowYears,
    observationCount: n,
    meanPct,
    medianPct,
    minPct: worstWindow.cagrPct,
    maxPct: bestWindow.cagrPct,
    stdDevPct,
    positivePct: (positiveCount / n) * 100,
    aboveTargetPct: targetPct !== null ? (aboveTargetCount / n) * 100 : null,
    targetPct,
    bestWindow,
    worstWindow,
    timeSeries,
    histogram,
  };
}

// ---------------------------------------------------------------------------
// Crash & Recovery Drawdown Episode Detection (Real Historical NAV Only)
// ---------------------------------------------------------------------------

export interface DrawdownEvent {
  id: string;
  peakDate: string;
  peakNav: number;
  troughDate: string;
  troughNav: number;
  drawdownPct: number;
  recoveryDate: string | null;
  fallDays: number;
  recoveryDays: number | null;
  totalUnderwaterDays: number | null;
  isRecovered: boolean;
}

/**
 * Extracts distinct non-overlapping peak-to-trough-to-recovery drawdown episodes
 * strictly from verified historical NAV points (minimum fall depth threshold).
 */
export function detectDrawdownEvents(
  points: NavDataPoint[],
  minDepthPct = 10
): DrawdownEvent[] {
  if (points.length < 2) return [];
  const threshold = -Math.abs(minDepthPct);

  const events: DrawdownEvent[] = [];
  let peakNav = points[0].nav;
  let peakDate = points[0].date;
  let inDrawdown = false;
  let troughNav = points[0].nav;
  let troughDate = points[0].date;
  let maxDepth = 0;

  for (let i = 1; i < points.length; i += 1) {
    const pt = points[i];

    if (pt.nav >= peakNav) {
      if (inDrawdown && maxDepth <= threshold) {
        events.push({
          id: `${peakDate}-${troughDate}`,
          peakDate,
          peakNav,
          troughDate,
          troughNav,
          drawdownPct: maxDepth,
          recoveryDate: pt.date,
          fallDays: diffDaysIso(peakDate, troughDate),
          recoveryDays: diffDaysIso(troughDate, pt.date),
          totalUnderwaterDays: diffDaysIso(peakDate, pt.date),
          isRecovered: true,
        });
      }
      peakNav = pt.nav;
      peakDate = pt.date;
      inDrawdown = false;
      troughNav = pt.nav;
      troughDate = pt.date;
      maxDepth = 0;
    } else {
      const depth = ((pt.nav / peakNav) - 1) * 100;
      if (depth <= threshold) {
        inDrawdown = true;
      }
      if (depth < maxDepth) {
        maxDepth = depth;
        troughNav = pt.nav;
        troughDate = pt.date;
      }
    }
  }

  // Handle ongoing unrecovered drawdown at latest date
  if (inDrawdown && maxDepth <= threshold) {
    events.push({
      id: `${peakDate}-${troughDate}`,
      peakDate,
      peakNav,
      troughDate,
      troughNav,
      drawdownPct: maxDepth,
      recoveryDate: null,
      fallDays: diffDaysIso(peakDate, troughDate),
      recoveryDays: null,
      totalUnderwaterDays: null,
      isRecovered: false,
    });
  }

  // Sort deepest crashes first
  return events.sort((a, b) => a.drawdownPct - b.drawdownPct);
}

// ---------------------------------------------------------------------------
// Multi-Fund SWP Basket Backtest (Actual NAV Units + Escalation + Shortfall)
// ---------------------------------------------------------------------------

export interface SwpFundInput {
  schemeCode: string;
  label: string;
  weightPct: number;
  points: NavDataPoint[];
}

export interface SwpLedgerRow {
  monthNumber: number;
  scheduledDate: string;
  navDate: string;
  requestedWithdrawal: number;
  actualWithdrawal: number;
  shortfall: number;
  portfolioValueAfter: number;
  remainingUnitsSummary: string;
}

export interface SwpBacktestResult {
  startDate: string;
  endDate: string;
  initialCorpus: number;
  totalWithdrawn: number;
  totalShortfall: number;
  endingValue: number;
  withdrawalsCompleted: number;
  depletedDate: string | null;
  isDepleted: boolean;
  xirrPct: number | null;
  series: { date: string; corpus: number; cumulativeWithdrawn: number }[];
  ledger: SwpLedgerRow[];
}

export function calculateMultiFundSwpBacktest(
  funds: SwpFundInput[],
  initialCorpus: number,
  monthlyWithdrawal: number,
  startIso: string,
  endIso?: string,
  withdrawalDay = 5,
  annualEscalationPct = 0
): SwpBacktestResult | null {
  const valid = funds.filter((f) => f.points.length >= 2 && f.weightPct > 0);
  if (
    valid.length === 0 ||
    !Number.isFinite(initialCorpus) ||
    initialCorpus <= 0 ||
    !Number.isFinite(monthlyWithdrawal) ||
    monthlyWithdrawal <= 0
  ) {
    return null;
  }

  const totalWeight = valid.reduce((sum, f) => sum + f.weightPct, 0);
  if (totalWeight <= 0) return null;

  // Determine common end bound
  const earliestLatest = valid
    .map((f) => f.points[f.points.length - 1].date)
    .reduce((a, b) => (a < b ? a : b));
  const endBound = endIso && endIso < earliestLatest ? endIso : earliestLatest;

  // Ensure all selected funds existed on or near startIso
  const buyPts = valid.map((f) => findNavOnOrAfter(f.points, startIso));
  if (buyPts.some((p) => !p)) return null;

  const actualStartDate = buyPts
    .map((p) => p!.date)
    .reduce((a, b) => (a > b ? a : b));

  if (actualStartDate >= endBound) return null;

  // Initialize exact starting units per scheme
  const holdings = valid.map((f) => {
    const navPt = findNavOnOrAfter(f.points, actualStartDate)!;
    const allocated = initialCorpus * (f.weightPct / totalWeight);
    return {
      schemeCode: f.schemeCode,
      label: f.label,
      points: f.points,
      units: allocated / navPt.nav,
    };
  });

  const safeDay = Math.min(28, Math.max(1, Math.round(withdrawalDay)));
  const safeEscalation = Math.max(0, Math.min(50, Number.isFinite(annualEscalationPct) ? annualEscalationPct : 0));

  let [year, month] = actualStartDate.split('-').map((n) => Number.parseInt(n, 10));
  // Advance to next month so first SWP runs 1 month after initial purchase
  month += 1;
  if (month > 12) {
    month = 1;
    year += 1;
  }

  const flows: CashFlow[] = [{ date: actualStartDate, amount: -initialCorpus }];
  const ledger: SwpLedgerRow[] = [];
  const series: { date: string; corpus: number; cumulativeWithdrawn: number }[] = [
    { date: actualStartDate, corpus: Math.round(initialCorpus), cumulativeWithdrawn: 0 },
  ];

  let totalWithdrawn = 0;
  let totalShortfall = 0;
  let withdrawalsCompleted = 0;
  let depletedDate: string | null = null;

  for (let guard = 0; guard < 600; guard += 1) {
    const scheduledIso = `${year}-${String(month).padStart(2, '0')}-${String(safeDay).padStart(2, '0')}`;
    if (scheduledIso > endBound) break;

    const completedYears = Math.floor(guard / 12);
    const requested =
      safeEscalation > 0
        ? monthlyWithdrawal * Math.pow(1 + safeEscalation / 100, completedYears)
        : monthlyWithdrawal;

    // Resolve business-day NAV for each holding on or after scheduledIso
    const currentNavs = holdings.map((h) => findNavOnOrAfter(h.points, scheduledIso) ?? findNavOnOrBefore(h.points, endBound));
    if (currentNavs.some((n) => !n)) break;
    const navDate = currentNavs[0]!.date;
    if (navDate > endBound) break;

    // Compute pre-withdrawal value per holding
    const values = holdings.map((h, i) => Math.max(0, h.units * currentNavs[i]!.nav));
    const totalVal = values.reduce((a, b) => a + b, 0);

    let actualWithdrawn = 0;
    let shortfall = 0;

    if (totalVal <= 0.01) {
      shortfall = requested;
      if (!depletedDate) depletedDate = navDate;
    } else if (totalVal <= requested) {
      actualWithdrawn = totalVal;
      shortfall = requested - totalVal;
      for (const h of holdings) h.units = 0;
      if (!depletedDate) depletedDate = navDate;
    } else {
      // Proportional redemption across funds with positive remaining value
      for (let i = 0; i < holdings.length; i += 1) {
        const share = values[i] / totalVal;
        const redeemAmount = requested * share;
        const nav = currentNavs[i]!.nav;
        const redeemUnits = Math.min(holdings[i].units, redeemAmount / nav);
        holdings[i].units = Math.max(0, holdings[i].units - redeemUnits);
        actualWithdrawn += redeemUnits * nav;
      }
    }

    const valueAfter = holdings.reduce(
      (sum, h, i) => sum + h.units * currentNavs[i]!.nav,
      0
    );

    totalWithdrawn += actualWithdrawn;
    totalShortfall += shortfall;
    if (actualWithdrawn > 0) {
      withdrawalsCompleted += 1;
      flows.push({ date: navDate, amount: actualWithdrawn });
    }

    ledger.push({
      monthNumber: guard + 1,
      scheduledDate: scheduledIso,
      navDate,
      requestedWithdrawal: requested,
      actualWithdrawal: actualWithdrawn,
      shortfall,
      portfolioValueAfter: valueAfter,
      remainingUnitsSummary: holdings
        .map((h) => h.units.toFixed(2))
        .join(' / '),
    });

    series.push({
      date: navDate,
      corpus: Math.round(valueAfter),
      cumulativeWithdrawn: Math.round(totalWithdrawn),
    });

    if (depletedDate) break;

    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }

  // Final valuation on endBound
  let endingValue = 0;
  let actualEndDate = actualStartDate;
  for (const h of holdings) {
    const endNav = findNavOnOrBefore(h.points, endBound);
    if (endNav) {
      endingValue += h.units * endNav.nav;
      if (endNav.date > actualEndDate) actualEndDate = endNav.date;
    }
  }

  if (endingValue > 0.01) {
    flows.push({ date: actualEndDate, amount: endingValue });
  }

  const xirrPct =
    diffDaysIso(actualStartDate, actualEndDate) >= 30 ? calculateXirr(flows) : null;

  return {
    startDate: actualStartDate,
    endDate: actualEndDate,
    initialCorpus,
    totalWithdrawn,
    totalShortfall,
    endingValue,
    withdrawalsCompleted,
    depletedDate,
    isDepleted: depletedDate !== null,
    xirrPct,
    series,
    ledger,
  };
}

// ---------------------------------------------------------------------------
// Point-to-Point Returns Between Two Dates
// ---------------------------------------------------------------------------

export interface PointToPointResult {
  requestedStartDate: string;
  requestedEndDate: string;
  actualStartDate: string;
  actualEndDate: string;
  startNav: number;
  endNav: number;
  investedAmount: number;
  unitsPurchased: number;
  endingValue: number;
  gain: number;
  absoluteReturnPct: number;
  cagrPct: number | null;
  annualizedSimplePct: number | null;
  daysHeld: number;
  yearsHeld: number;
  chartSeries: { date: string; nav: number; value: number }[];
}

export function calculatePointToPointReturns(
  points: NavDataPoint[],
  requestedStartIso: string,
  requestedEndIso: string,
  amount = 100000
): PointToPointResult | null {
  if (points.length < 2 || !Number.isFinite(amount) || amount <= 0) return null;
  if (!requestedStartIso || !requestedEndIso || requestedStartIso >= requestedEndIso) {
    return null;
  }

  const startPt = findNavOnOrAfter(points, requestedStartIso);
  const endPt = findNavOnOrBefore(points, requestedEndIso);
  if (!startPt || !endPt || startPt.date >= endPt.date) return null;

  const units = amount / startPt.nav;
  const endingValue = units * endPt.nav;
  const gain = endingValue - amount;
  const absoluteReturnPct = ((endingValue / amount) - 1) * 100;
  const daysHeld = diffDaysIso(startPt.date, endPt.date);
  const yearsHeld = daysHeld / 365.25;
  const cagrPct = daysHeld >= 365 ? calculateCagr(startPt.nav, endPt.nav, startPt.date, endPt.date) : null;
  const annualizedSimplePct = daysHeld >= 1 ? (absoluteReturnPct / daysHeld) * 365.25 : null;

  const windowPts = points.filter((p) => p.date >= startPt.date && p.date <= endPt.date);
  const step = Math.max(1, Math.floor(windowPts.length / 220));
  const chartSeries = windowPts
    .filter((_, idx) => idx % step === 0 || idx === windowPts.length - 1)
    .map((p) => ({
      date: p.date,
      nav: p.nav,
      value: Number((units * p.nav).toFixed(2)),
    }));

  return {
    requestedStartDate: requestedStartIso,
    requestedEndDate: requestedEndIso,
    actualStartDate: startPt.date,
    actualEndDate: endPt.date,
    startNav: startPt.nav,
    endNav: endPt.nav,
    investedAmount: amount,
    unitsPurchased: units,
    endingValue,
    gain,
    absoluteReturnPct,
    cagrPct,
    annualizedSimplePct,
    daysHeld,
    yearsHeld,
    chartSeries,
  };
}

// ---------------------------------------------------------------------------
// Portfolio Overlap (Official AMC Disclosure CSVs, Zero Fabrication)
// ---------------------------------------------------------------------------

export interface HoldingRecord {
  company: string;
  isin?: string;
  sector: string;
  weightPct: number;
}

export interface OverlapHoldingRow {
  key: string;
  company: string;
  sector: string;
  weightA: number;
  weightB: number;
  overlapWeight: number;
  combinedExposure: number;
  status: 'common' | 'onlyA' | 'onlyB';
}

export interface SectorOverlapRow {
  sector: string;
  weightA: number;
  weightB: number;
  overlapWeight: number;
}

export interface PortfolioOverlapResult {
  totalOverlapPct: number;
  commonCount: number;
  uniqueCountA: number;
  uniqueCountB: number;
  totalWeightA: number;
  totalWeightB: number;
  commonHoldings: OverlapHoldingRow[];
  onlyAHoldings: OverlapHoldingRow[];
  onlyBHoldings: OverlapHoldingRow[];
  sectorBreakdown: SectorOverlapRow[];
}

function normalizeCompanyKey(name: string, isin?: string): string {
  const cleanIsin = (isin ?? '').trim().toUpperCase();
  if (/^IN[A-Z0-9]{10}$/.test(cleanIsin)) return cleanIsin;
  return name
    .toLowerCase()
    .replace(/\b(ltd|limited|inc|plc|corp|corporation|india|the)\b\.?/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function calculatePortfolioOverlap(
  holdingsA: HoldingRecord[],
  holdingsB: HoldingRecord[]
): PortfolioOverlapResult {
  const mapA = new Map<string, HoldingRecord>();
  const mapB = new Map<string, HoldingRecord>();

  for (const h of holdingsA) {
    if (!h.company.trim() || !Number.isFinite(h.weightPct) || h.weightPct <= 0) continue;
    const key = normalizeCompanyKey(h.company, h.isin);
    const existing = mapA.get(key);
    if (existing) {
      existing.weightPct += h.weightPct;
    } else {
      mapA.set(key, { ...h, sector: h.sector.trim() || 'Unclassified' });
    }
  }

  for (const h of holdingsB) {
    if (!h.company.trim() || !Number.isFinite(h.weightPct) || h.weightPct <= 0) continue;
    const key = normalizeCompanyKey(h.company, h.isin);
    const existing = mapB.get(key);
    if (existing) {
      existing.weightPct += h.weightPct;
    } else {
      mapB.set(key, { ...h, sector: h.sector.trim() || 'Unclassified' });
    }
  }

  const allKeys = new Set([...mapA.keys(), ...mapB.keys()]);
  const commonHoldings: OverlapHoldingRow[] = [];
  const onlyAHoldings: OverlapHoldingRow[] = [];
  const onlyBHoldings: OverlapHoldingRow[] = [];
  let totalOverlapPct = 0;

  const sectorA = new Map<string, number>();
  const sectorB = new Map<string, number>();
  let totalWeightA = 0;
  let totalWeightB = 0;

  for (const h of mapA.values()) {
    totalWeightA += h.weightPct;
    sectorA.set(h.sector, (sectorA.get(h.sector) ?? 0) + h.weightPct);
  }
  for (const h of mapB.values()) {
    totalWeightB += h.weightPct;
    sectorB.set(h.sector, (sectorB.get(h.sector) ?? 0) + h.weightPct);
  }

  for (const key of allKeys) {
    const a = mapA.get(key);
    const b = mapB.get(key);
    const wa = a?.weightPct ?? 0;
    const wb = b?.weightPct ?? 0;
    const overlap = Math.min(wa, wb);

    const row: OverlapHoldingRow = {
      key,
      company: a?.company ?? b?.company ?? key,
      sector: a?.sector ?? b?.sector ?? 'Unclassified',
      weightA: wa,
      weightB: wb,
      overlapWeight: overlap,
      combinedExposure: wa + wb,
      status: a && b ? 'common' : a ? 'onlyA' : 'onlyB',
    };

    if (a && b) {
      totalOverlapPct += overlap;
      commonHoldings.push(row);
    } else if (a) {
      onlyAHoldings.push(row);
    } else {
      onlyBHoldings.push(row);
    }
  }

  commonHoldings.sort((x, y) => y.overlapWeight - x.overlapWeight);
  onlyAHoldings.sort((x, y) => y.weightA - x.weightA);
  onlyBHoldings.sort((x, y) => y.weightB - x.weightB);

  const allSectors = new Set([...sectorA.keys(), ...sectorB.keys()]);
  const sectorBreakdown: SectorOverlapRow[] = Array.from(allSectors)
    .map((sector) => {
      const wa = sectorA.get(sector) ?? 0;
      const wb = sectorB.get(sector) ?? 0;
      return { sector, weightA: wa, weightB: wb, overlapWeight: Math.min(wa, wb) };
    })
    .sort((x, y) => Math.max(y.weightA, y.weightB) - Math.max(x.weightA, x.weightB));

  return {
    totalOverlapPct,
    commonCount: commonHoldings.length,
    uniqueCountA: onlyAHoldings.length,
    uniqueCountB: onlyBHoldings.length,
    totalWeightA,
    totalWeightB,
    commonHoldings,
    onlyAHoldings,
    onlyBHoldings,
    sectorBreakdown,
  };
}

/**
 * Parses an in-memory CSV of monthly AMC portfolio disclosures.
 * Expected headers (case-insensitive, flexible): Company/Name/Security, ISIN (optional), Sector (optional), Weight/WeightPct/% (required).
 */
export function parseHoldingsCsv(csvText: string): {
  holdings: HoldingRecord[];
  droppedRows: number;
} {
  const lines = csvText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length === 0) return { holdings: [], droppedRows: 0 };

  const splitCsvLine = (line: string): string[] => {
    const out: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
      if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === ',' && !inQuotes) {
        out.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    out.push(current.trim());
    return out;
  };

  const firstCols = splitCsvLine(lines[0]).map((c) => c.toLowerCase());
  const companyIdx = firstCols.findIndex((c) => /company|security|name|stock|holding/.test(c));
  const isinIdx = firstCols.findIndex((c) => c.includes('isin'));
  const sectorIdx = firstCols.findIndex((c) => /sector|industry/.test(c));
  const weightIdx = firstCols.findIndex((c) => /weight|alloc|%/.test(c));

  const hasHeader = companyIdx >= 0 && weightIdx >= 0;
  const startRow = hasHeader ? 1 : 0;
  const cIdx = hasHeader ? companyIdx : 0;
  const sIdx = hasHeader ? sectorIdx : 1;
  const wIdx = hasHeader ? weightIdx : 2;
  const iIdx = hasHeader ? isinIdx : -1;

  const holdings: HoldingRecord[] = [];
  let droppedRows = 0;

  for (let r = startRow; r < lines.length; r += 1) {
    const cols = splitCsvLine(lines[r]);
    const company = cols[cIdx]?.trim() ?? '';
    const rawWeight = (cols[wIdx] ?? '').replace(/%/g, '').trim();
    const weightPct = Number.parseFloat(rawWeight);

    if (!company || !Number.isFinite(weightPct) || weightPct <= 0) {
      droppedRows += 1;
      continue;
    }

    holdings.push({
      company,
      isin: iIdx >= 0 ? cols[iIdx]?.trim() || undefined : undefined,
      sector: sIdx >= 0 ? cols[sIdx]?.trim() || 'Unclassified' : 'Unclassified',
      weightPct,
    });
  }

  return { holdings, droppedRows };
}

/**
 * Safely encodes tabular data to CSV and triggers a browser file download.
 */
export function downloadCsvFile(
  filename: string,
  headers: string[],
  rows: (string | number | null | undefined)[][]
): void {
  const escapeCell = (cell: string | number | null | undefined): string => {
    if (cell === null || cell === undefined) return '';
    const str = String(cell);
    // Mitigate spreadsheet formula injection
    const safeStr = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
    if (/[",\n\r]/.test(safeStr)) {
      return `"${safeStr.replace(/"/g, '""')}"`;
    }
    return safeStr;
  };

  const csvContent = [
    headers.map(escapeCell).join(','),
    ...rows.map((r) => r.map(escapeCell).join(',')),
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
