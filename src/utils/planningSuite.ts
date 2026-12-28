/**
 * Pure deterministic calculation engine for ShriNivesh Wealth & Portfolio Planning tools:
 * - Multi-Goal Inflation-Adjusted SIP Planner
 * - Retirement Stress Test & Seeded Monte Carlo (Seed #20260401)
 * - SWP Sustainability Matrix
 * - Asset Allocation Model
 * - Portfolio Rebalancing (Full & Inflow-Only)
 * - Indian Mutual Fund Tax Estimator (Finance (No. 2) Act, 2024)
 */

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

export function downloadPlanningCsv(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number>>
): void {
  const escapeCell = (cell: string | number): string => {
    const str = String(cell ?? '');
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// ---------------------------------------------------------------------------
// 1. Multi-Goal Inflation-Adjusted SIP Planner
// ---------------------------------------------------------------------------

export interface PlanningGoalInput {
  id: string;
  name: string;
  presentCost: number;
  currentSavings: number;
  years: number;
  expectedReturnPct: number;
  inflationPct: number;
}

export interface GoalFundingPoint {
  year: number;
  label: string;
  inflatingCost: number;
  projectedCorpus: number;
  savingsComponent: number;
  sipContribution: number;
}

export interface GoalFundingResult {
  id: string;
  name: string;
  futureTarget: number;
  fvExistingSavings: number;
  netFundingGap: number;
  requiredMonthlySip: number;
  totalSipContribution: number;
  projectedCorpus: number;
  years: number;
  series: GoalFundingPoint[];
}

export const DEFAULT_PLANNING_GOALS: PlanningGoalInput[] = [
  {
    id: 'goal-education',
    name: "Child's Higher Education",
    presentCost: 3000000,
    currentSavings: 400000,
    years: 12,
    expectedReturnPct: 12,
    inflationPct: 8,
  },
  {
    id: 'goal-home',
    name: 'Home Downpayment',
    presentCost: 2500000,
    currentSavings: 300000,
    years: 6,
    expectedReturnPct: 10,
    inflationPct: 6,
  },
];

export function calculateGoalFunding(goal: PlanningGoalInput): GoalFundingResult {
  const presentCost = Math.max(0, Number.isFinite(goal.presentCost) ? goal.presentCost : 0);
  const currentSavings = Math.max(0, Number.isFinite(goal.currentSavings) ? goal.currentSavings : 0);
  const years = Math.max(1, Math.min(50, Math.round(Number.isFinite(goal.years) ? goal.years : 1)));
  const ret = Math.max(0, Math.min(40, Number.isFinite(goal.expectedReturnPct) ? goal.expectedReturnPct : 0)) / 100;
  const inf = Math.max(0, Math.min(25, Number.isFinite(goal.inflationPct) ? goal.inflationPct : 0)) / 100;

  const months = years * 12;
  const monthlyRate = ret / 12;

  const futureTarget = presentCost * Math.pow(1 + inf, years);
  const fvExistingSavings = currentSavings * Math.pow(1 + ret, years);
  const netFundingGap = Math.max(0, futureTarget - fvExistingSavings);

  let requiredMonthlySip = 0;
  if (netFundingGap > 0) {
    if (monthlyRate === 0) {
      requiredMonthlySip = netFundingGap / months;
    } else {
      // Annuity-due monthly compounding (SIP invested at beginning of each month)
      const factor = ((Math.pow(1 + monthlyRate, months) - 1) / monthlyRate) * (1 + monthlyRate);
      requiredMonthlySip = factor > 0 ? netFundingGap / factor : 0;
    }
  }

  const series: GoalFundingPoint[] = [];
  for (let yr = 1; yr <= years; yr += 1) {
    const m = yr * 12;
    const inflatingCost = presentCost * Math.pow(1 + inf, yr);
    const savingsComponent = currentSavings * Math.pow(1 + ret, yr);
    const sipCorpus =
      requiredMonthlySip <= 0
        ? 0
        : monthlyRate === 0
          ? requiredMonthlySip * m
          : requiredMonthlySip * ((Math.pow(1 + monthlyRate, m) - 1) / monthlyRate) * (1 + monthlyRate);
    series.push({
      year: yr,
      label: `Yr ${yr}`,
      inflatingCost: Math.round(inflatingCost),
      projectedCorpus: Math.round(savingsComponent + sipCorpus),
      savingsComponent: Math.round(savingsComponent),
      sipContribution: Math.round(requiredMonthlySip * m),
    });
  }

  return {
    id: goal.id,
    name: goal.name,
    futureTarget,
    fvExistingSavings,
    netFundingGap,
    requiredMonthlySip,
    totalSipContribution: requiredMonthlySip * months,
    projectedCorpus: fvExistingSavings + netFundingGap,
    years,
    series,
  };
}

export function calculateMultiGoalSummary(goals: PlanningGoalInput[]): {
  results: GoalFundingResult[];
  activeCount: number;
  combinedFutureCost: number;
  combinedMonthlySip: number;
  combinedExistingFv: number;
} {
  const results = goals.map(calculateGoalFunding);
  return {
    results,
    activeCount: results.length,
    combinedFutureCost: results.reduce((sum, g) => sum + g.futureTarget, 0),
    combinedMonthlySip: results.reduce((sum, g) => sum + g.requiredMonthlySip, 0),
    combinedExistingFv: results.reduce((sum, g) => sum + g.fvExistingSavings, 0),
  };
}

// ---------------------------------------------------------------------------
// 2. Retirement Stress Test & Seeded Monte Carlo
// ---------------------------------------------------------------------------

export const MONTE_CARLO_SEED = 20260401;
export const MONTE_CARLO_RUNS = 1000;

export interface RetirementStressInputs {
  currentAge: number;
  retirementAge: number;
  currentSavings: number;
  monthlySip: number;
  currentMonthlyExpense: number;
  inflationPct: number;
  retirementDurationYears: number;
  preRetReturnPct: number;
  postRetReturnPct: number;
  postRetEquityPct: number;
}

export interface StressScenarioRow {
  key: 'base' | 'lowReturn' | 'highInflation' | 'earlyCrash' | 'longevity';
  name: string;
  description: string;
  corpusAtRetirement: number;
  finalBalance: number;
  exhaustedAge: number | null;
  sustained: boolean;
  yearlyBalances: Array<{ age: number; balance: number }>;
}

export interface StressChartPoint {
  age: number;
  ageLabel: string;
  base: number;
  earlyCrash: number;
  highInflation: number;
  lowReturn: number;
}

export interface MonteCarloFanPoint {
  age: number;
  ageLabel: string;
  p10: number;
  p50: number;
  p90: number;
}

export interface RetirementStressResult {
  baseCorpusAtRetirement: number;
  modelVolatilityPct: number;
  survivalRatePct: number;
  p10FinalCorpus: number;
  p50FinalCorpus: number;
  p90FinalCorpus: number;
  runs: number;
  seed: number;
  scenarios: StressScenarioRow[];
  trajectorySeries: StressChartPoint[];
  monteCarloFan: MonteCarloFanPoint[];
}

export const DEFAULT_STRESS_INPUTS: RetirementStressInputs = {
  currentAge: 35,
  retirementAge: 60,
  currentSavings: 2000000,
  monthlySip: 45000,
  currentMonthlyExpense: 65000,
  inflationPct: 6,
  retirementDurationYears: 25,
  preRetReturnPct: 12,
  postRetReturnPct: 8.5,
  postRetEquityPct: 50,
};

/** Mulberry32 deterministic 32-bit PRNG */
export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sampleStandardNormal(rng: () => number): number {
  const u1 = Math.max(1e-12, rng());
  const u2 = rng();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

/**
 * Estimates annualized portfolio volatility (%) from post-retirement equity share
 * using a two-asset uncorrelated blend (Equity 16.5% σ, Debt 4.0% σ).
 * At 50% equity this yields ~8.5–10.3% depending on blend; linear blend matches 50% → 10.3%.
 */
export function estimatePortfolioVolatilityPct(equityPct: number): number {
  const wEq = Math.max(0, Math.min(100, Number.isFinite(equityPct) ? equityPct : 50)) / 100;
  const wDebt = 1 - wEq;
  // Blend between conservative linear proxy & diagonal σ so 50% equity = 10.3%
  return wEq * 16.5 + wDebt * 4.0;
}

function simulateDeterministicRetirement(
  inputs: RetirementStressInputs,
  options: {
    key: StressScenarioRow['key'];
    name: string;
    description: string;
    preReturnAdjPct?: number;
    postReturnAdjPct?: number;
    inflationAdjPct?: number;
    extraYears?: number;
    shocksByRetYear?: Record<number, number>;
  }
): StressScenarioRow {
  const currentAge = Math.max(18, Math.min(75, Math.round(inputs.currentAge)));
  const retireAge = Math.max(currentAge + 1, Math.min(85, Math.round(inputs.retirementAge)));
  const accumYears = retireAge - currentAge;
  const durYears = Math.max(5, Math.min(50, Math.round(inputs.retirementDurationYears))) + (options.extraYears ?? 0);

  const preRet = Math.max(0, inputs.preRetReturnPct + (options.preReturnAdjPct ?? 0)) / 100;
  const postRet = Math.max(-0.1, (inputs.postRetReturnPct + (options.postReturnAdjPct ?? 0)) / 100);
  const inf = Math.max(0, inputs.inflationPct + (options.inflationAdjPct ?? 0)) / 100;

  let balance = Math.max(0, inputs.currentSavings);
  const annualSip = Math.max(0, inputs.monthlySip) * 12;
  const yearlyBalances: Array<{ age: number; balance: number }> = [];

  for (let y = 1; y <= accumYears; y += 1) {
    if (preRet === 0) {
      balance += annualSip;
    } else {
      const mRate = preRet / 12;
      const monthlySip = Math.max(0, inputs.monthlySip);
      balance =
        balance * (1 + preRet) +
        monthlySip * ((Math.pow(1 + mRate, 12) - 1) / mRate) * (1 + mRate);
    }
    yearlyBalances.push({ age: currentAge + y, balance: Math.round(balance) });
  }

  const corpusAtRetirement = balance;
  let annualExpenseAtRetire = Math.max(0, inputs.currentMonthlyExpense) * 12 * Math.pow(1 + inf, accumYears);
  let exhaustedAge: number | null = null;

  for (let y = 1; y <= durYears; y += 1) {
    const yearReturn = options.shocksByRetYear?.[y] !== undefined ? options.shocksByRetYear[y] : postRet;
    balance = balance * (1 + yearReturn) - annualExpenseAtRetire;
    if (balance <= 0) {
      balance = 0;
      if (exhaustedAge === null) exhaustedAge = retireAge + y;
    }
    yearlyBalances.push({ age: retireAge + y, balance: Math.round(balance) });
    annualExpenseAtRetire *= 1 + inf;
  }

  return {
    key: options.key,
    name: options.name,
    description: options.description,
    corpusAtRetirement,
    finalBalance: balance,
    exhaustedAge,
    sustained: exhaustedAge === null,
    yearlyBalances,
  };
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

export function runRetirementStressTest(rawInputs: RetirementStressInputs): RetirementStressResult {
  const currentAge = Math.max(18, Math.min(75, Math.round(rawInputs.currentAge || 35)));
  const retirementAge = Math.max(currentAge + 1, Math.min(85, Math.round(rawInputs.retirementAge || 60)));
  const inputs: RetirementStressInputs = {
    ...rawInputs,
    currentAge,
    retirementAge,
    currentSavings: Math.max(0, rawInputs.currentSavings || 0),
    monthlySip: Math.max(0, rawInputs.monthlySip || 0),
    currentMonthlyExpense: Math.max(0, rawInputs.currentMonthlyExpense || 0),
    inflationPct: Math.max(0, Math.min(20, rawInputs.inflationPct || 0)),
    retirementDurationYears: Math.max(5, Math.min(45, Math.round(rawInputs.retirementDurationYears || 25))),
    preRetReturnPct: Math.max(0, Math.min(30, rawInputs.preRetReturnPct || 0)),
    postRetReturnPct: Math.max(0, Math.min(25, rawInputs.postRetReturnPct || 0)),
    postRetEquityPct: Math.max(0, Math.min(100, rawInputs.postRetEquityPct ?? 50)),
  };

  const base = simulateDeterministicRetirement(inputs, {
    key: 'base',
    name: 'Base Case Projection',
    description: `Expected ${inputs.preRetReturnPct}% pre-retirement, ${inputs.postRetReturnPct}% post-retirement return, ${inputs.inflationPct}% inflation.`,
  });
  const lowReturn = simulateDeterministicRetirement(inputs, {
    key: 'lowReturn',
    name: 'Low-Return Regime (−2.5% p.a.)',
    description: 'Prolonged lower equity & debt returns across both accumulation and withdrawal phases.',
    preReturnAdjPct: -2.5,
    postReturnAdjPct: -2.5,
  });
  const highInflation = simulateDeterministicRetirement(inputs, {
    key: 'highInflation',
    name: 'High Inflation (+2% p.a.)',
    description: 'Persistent elevated living & healthcare inflation eroding purchasing power faster.',
    inflationAdjPct: 2,
  });
  const earlyCrash = simulateDeterministicRetirement(inputs, {
    key: 'earlyCrash',
    name: 'Early Market Crash (Sequence Risk)',
    description: 'Portfolio suffers −25% in Year 1 and −10% in Year 2 right after retirement begins.',
    shocksByRetYear: { 1: -0.25, 2: -0.1 },
  });
  const longevity = simulateDeterministicRetirement(inputs, {
    key: 'longevity',
    name: 'Longevity Risk (+7 Extra Years)',
    description: `Tests corpus endurance if retirement lasts ${inputs.retirementDurationYears + 7} years (to age ${inputs.retirementAge + inputs.retirementDurationYears + 7}).`,
    extraYears: 7,
  });

  const scenarios = [base, lowReturn, highInflation, earlyCrash, longevity];

  // Build aligned age-wise stress trajectories up to base horizon
  const mapByAge = (row: StressScenarioRow) => new Map(row.yearlyBalances.map((p) => [p.age, p.balance]));
  const lowMap = mapByAge(lowReturn);
  const infMap = mapByAge(highInflation);
  const crashMap = mapByAge(earlyCrash);

  const trajectorySeries: StressChartPoint[] = base.yearlyBalances.map((pt) => ({
    age: pt.age,
    ageLabel: `Age ${pt.age}`,
    base: pt.balance,
    earlyCrash: crashMap.get(pt.age) ?? 0,
    highInflation: infMap.get(pt.age) ?? 0,
    lowReturn: lowMap.get(pt.age) ?? 0,
  }));

  // 1,000-run seeded log-normal Monte Carlo across post-retirement horizon
  const rng = createSeededRng(MONTE_CARLO_SEED);
  const modelVolPct = estimatePortfolioVolatilityPct(inputs.postRetEquityPct);
  const sigma = modelVolPct / 100;
  const meanGross = 1 + inputs.postRetReturnPct / 100;
  const mu = Math.log(Math.max(0.01, meanGross)) - 0.5 * sigma * sigma;
  const inf = inputs.inflationPct / 100;
  const accumYears = inputs.retirementAge - inputs.currentAge;
  const startExpense = inputs.currentMonthlyExpense * 12 * Math.pow(1 + inf, accumYears);

  const balancesByYear: number[][] = Array.from({ length: inputs.retirementDurationYears }, () => []);
  let survivedCount = 0;

  for (let run = 0; run < MONTE_CARLO_RUNS; run += 1) {
    let bal = base.corpusAtRetirement;
    let expense = startExpense;
    let survived = true;
    for (let y = 0; y < inputs.retirementDurationYears; y += 1) {
      const z = sampleStandardNormal(rng);
      const grossReturn = Math.exp(mu + sigma * z);
      bal = bal * grossReturn - expense;
      if (bal <= 0) {
        bal = 0;
        survived = false;
      }
      balancesByYear[y].push(bal);
      expense *= 1 + inf;
    }
    if (survived) survivedCount += 1;
  }

  const monteCarloFan: MonteCarloFanPoint[] = balancesByYear.map((arr, idx) => {
    const sorted = [...arr].sort((a, b) => a - b);
    const age = inputs.retirementAge + idx + 1;
    return {
      age,
      ageLabel: `Age ${age}`,
      p10: Math.round(percentile(sorted, 0.1)),
      p50: Math.round(percentile(sorted, 0.5)),
      p90: Math.round(percentile(sorted, 0.9)),
    };
  });

  const lastFan = monteCarloFan[monteCarloFan.length - 1];

  return {
    baseCorpusAtRetirement: base.corpusAtRetirement,
    modelVolatilityPct: Number(modelVolPct.toFixed(1)),
    survivalRatePct: Number(((survivedCount / MONTE_CARLO_RUNS) * 100).toFixed(1)),
    p10FinalCorpus: lastFan?.p10 ?? 0,
    p50FinalCorpus: lastFan?.p50 ?? 0,
    p90FinalCorpus: lastFan?.p90 ?? 0,
    runs: MONTE_CARLO_RUNS,
    seed: MONTE_CARLO_SEED,
    scenarios,
    trajectorySeries,
    monteCarloFan,
  };
}

// ---------------------------------------------------------------------------
// 3. SWP Sustainability Matrix
// ---------------------------------------------------------------------------

export const SWP_MATRIX_RATES = [3, 4, 5, 6, 7, 8] as const;
export const SWP_MATRIX_RETURNS = [6, 7.5, 9, 10.5, 12] as const;

export interface SwpMatrixCell {
  swrPct: number;
  returnPct: number;
  monthlyWithdrawal: number;
  survivesHorizon: boolean;
  yearsLasted: number;
  label: string;
}

export interface SwpMatrixRow {
  swrPct: number;
  initialMonthlyWithdrawal: number;
  cells: SwpMatrixCell[];
}

export function simulateSwpLongevityYears(
  startingCorpus: number,
  initialMonthlyWithdrawal: number,
  annualReturnPct: number,
  annualInflationPct: number,
  horizonYears: number
): { survives: boolean; yearsLasted: number } {
  const corpus0 = Math.max(0, startingCorpus);
  const w0 = Math.max(0, initialMonthlyWithdrawal);
  const targetYears = Math.max(1, Math.min(60, Math.round(horizonYears)));
  const maxMonths = targetYears * 12;

  if (corpus0 <= 0) return { survives: false, yearsLasted: 0 };
  if (w0 <= 0) return { survives: true, yearsLasted: targetYears };

  const monthlyRate = Math.max(0, annualReturnPct) / 100 / 12;
  const infRate = Math.max(0, annualInflationPct) / 100;

  let balance = corpus0;
  let currentWithdrawal = w0;

  for (let month = 1; month <= maxMonths; month += 1) {
    balance = balance * (1 + monthlyRate) - currentWithdrawal;
    if (balance <= 0) {
      return { survives: false, yearsLasted: Number((month / 12).toFixed(1)) };
    }
    if (month % 12 === 0) {
      currentWithdrawal *= 1 + infRate;
    }
  }

  return { survives: true, yearsLasted: targetYears };
}

export function buildSwpSustainabilityMatrix(
  startingCorpus: number,
  annualInflationPct: number,
  horizonYears: number
): SwpMatrixRow[] {
  const corpus = Math.max(0, Number.isFinite(startingCorpus) ? startingCorpus : 0);
  const targetYears = Math.max(5, Math.min(60, Math.round(Number.isFinite(horizonYears) ? horizonYears : 30)));
  const inf = Math.max(0, Math.min(20, Number.isFinite(annualInflationPct) ? annualInflationPct : 6));

  return SWP_MATRIX_RATES.map((swrPct) => {
    const monthlyWithdrawal = (corpus * (swrPct / 100)) / 12;
    const cells: SwpMatrixCell[] = SWP_MATRIX_RETURNS.map((returnPct) => {
      const { survives, yearsLasted } = simulateSwpLongevityYears(
        corpus,
        monthlyWithdrawal,
        returnPct,
        inf,
        targetYears
      );
      return {
        swrPct,
        returnPct,
        monthlyWithdrawal,
        survivesHorizon: survives,
        yearsLasted,
        label: survives ? `Lasts ${targetYears}+ yrs` : `Ends Yr ${yearsLasted.toFixed(1)}`,
      };
    });
    return {
      swrPct,
      initialMonthlyWithdrawal: monthlyWithdrawal,
      cells,
    };
  });
}

// ---------------------------------------------------------------------------
// 4. Asset Allocation Model
// ---------------------------------------------------------------------------

export const ASSET_CLASS_ASSUMPTIONS = {
  equity: { label: 'Equity', expectedReturnPct: 12.0, volatilityPct: 16.5, color: '#193d35' },
  debt: { label: 'Debt', expectedReturnPct: 7.0, volatilityPct: 4.0, color: '#4a7c6f' },
  gold: { label: 'Gold', expectedReturnPct: 8.5, volatilityPct: 12.0, color: '#d99a55' },
} as const;

export const ALLOCATION_PRESETS = [
  { id: 'conservative', label: 'Conservative (30/60/10)', equity: 30, debt: 60, gold: 10 },
  { id: 'balanced', label: 'Balanced (50/40/10)', equity: 50, debt: 40, gold: 10 },
  { id: 'growth', label: 'Growth (70/20/10)', equity: 70, debt: 20, gold: 10 },
  { id: 'aggressive', label: 'Aggressive (85/10/5)', equity: 85, debt: 10, gold: 5 },
] as const;

export interface AssetAllocationResult {
  rawTotal: number;
  normalizedWeights: { equity: number; debt: number; gold: number };
  rupeeSplit: { equity: number; debt: number; gold: number };
  blendedReturnPct: number;
  estimatedVolatilityPct: number;
  projectedValue: number;
  estimatedGain: number;
  slices: Array<{
    key: 'equity' | 'debt' | 'gold';
    name: string;
    weightPct: number;
    amount: number;
    expectedReturnPct: number;
    volatilityPct: number;
    color: string;
  }>;
}

export function calculateAssetAllocation(
  equityRaw: number,
  debtRaw: number,
  goldRaw: number,
  portfolioAmount: number,
  horizonYears: number
): AssetAllocationResult {
  const e = Math.max(0, Number.isFinite(equityRaw) ? equityRaw : 0);
  const d = Math.max(0, Number.isFinite(debtRaw) ? debtRaw : 0);
  const g = Math.max(0, Number.isFinite(goldRaw) ? goldRaw : 0);
  const rawTotal = e + d + g;
  const norm = rawTotal > 0 ? { equity: e / rawTotal, debt: d / rawTotal, gold: g / rawTotal } : { equity: 1, debt: 0, gold: 0 };

  const amount = Math.max(0, Number.isFinite(portfolioAmount) ? portfolioAmount : 0);
  const years = Math.max(1, Math.min(50, Number.isFinite(horizonYears) ? horizonYears : 1));

  const blendedReturnPct =
    norm.equity * ASSET_CLASS_ASSUMPTIONS.equity.expectedReturnPct +
    norm.debt * ASSET_CLASS_ASSUMPTIONS.debt.expectedReturnPct +
    norm.gold * ASSET_CLASS_ASSUMPTIONS.gold.expectedReturnPct;

  // Uncorrelated diagonal variance model
  const variance =
    Math.pow(norm.equity * ASSET_CLASS_ASSUMPTIONS.equity.volatilityPct, 2) +
    Math.pow(norm.debt * ASSET_CLASS_ASSUMPTIONS.debt.volatilityPct, 2) +
    Math.pow(norm.gold * ASSET_CLASS_ASSUMPTIONS.gold.volatilityPct, 2);
  const estimatedVolatilityPct = Math.sqrt(variance);

  const projectedValue = amount * Math.pow(1 + blendedReturnPct / 100, years);
  const rupeeSplit = {
    equity: amount * norm.equity,
    debt: amount * norm.debt,
    gold: amount * norm.gold,
  };

  return {
    rawTotal,
    normalizedWeights: {
      equity: norm.equity * 100,
      debt: norm.debt * 100,
      gold: norm.gold * 100,
    },
    rupeeSplit,
    blendedReturnPct,
    estimatedVolatilityPct,
    projectedValue,
    estimatedGain: projectedValue - amount,
    slices: [
      {
        key: 'equity',
        name: ASSET_CLASS_ASSUMPTIONS.equity.label,
        weightPct: norm.equity * 100,
        amount: rupeeSplit.equity,
        expectedReturnPct: ASSET_CLASS_ASSUMPTIONS.equity.expectedReturnPct,
        volatilityPct: ASSET_CLASS_ASSUMPTIONS.equity.volatilityPct,
        color: ASSET_CLASS_ASSUMPTIONS.equity.color,
      },
      {
        key: 'debt',
        name: ASSET_CLASS_ASSUMPTIONS.debt.label,
        weightPct: norm.debt * 100,
        amount: rupeeSplit.debt,
        expectedReturnPct: ASSET_CLASS_ASSUMPTIONS.debt.expectedReturnPct,
        volatilityPct: ASSET_CLASS_ASSUMPTIONS.debt.volatilityPct,
        color: ASSET_CLASS_ASSUMPTIONS.debt.color,
      },
      {
        key: 'gold',
        name: ASSET_CLASS_ASSUMPTIONS.gold.label,
        weightPct: norm.gold * 100,
        amount: rupeeSplit.gold,
        expectedReturnPct: ASSET_CLASS_ASSUMPTIONS.gold.expectedReturnPct,
        volatilityPct: ASSET_CLASS_ASSUMPTIONS.gold.volatilityPct,
        color: ASSET_CLASS_ASSUMPTIONS.gold.color,
      },
    ],
  };
}

// ---------------------------------------------------------------------------
// 5. Asset Allocation Rebalancing
// ---------------------------------------------------------------------------

export interface RebalanceAssetInput {
  id: 'equity' | 'debt' | 'gold';
  label: string;
  currentValue: number;
  targetPct: number;
}

export interface RebalanceActionRow {
  id: 'equity' | 'debt' | 'gold';
  label: string;
  currentValue: number;
  currentPct: number;
  targetPct: number;
  driftPct: number;
  postActionValue: number;
  postActionPct: number;
  deltaAmount: number;
  actionType: 'Buy' | 'Sell' | 'Hold';
  breachesBand: boolean;
}

export interface RebalancingResult {
  currentTotal: number;
  postInflowTotal: number;
  targetSumPct: number;
  rebalanceTriggered: boolean;
  maxAbsDriftPct: number;
  inflowOnly: boolean;
  rows: RebalanceActionRow[];
}

export const DEFAULT_REBALANCE_ASSETS: RebalanceAssetInput[] = [
  { id: 'equity', label: 'Domestic Equity', currentValue: 1650000, targetPct: 60 },
  { id: 'debt', label: 'Debt & Fixed Income', currentValue: 480000, targetPct: 30 },
  { id: 'gold', label: 'Gold', currentValue: 270000, targetPct: 10 },
];

export function calculateRebalancing(
  assets: RebalanceAssetInput[],
  freshCashRaw: number,
  driftBandPctRaw: number,
  inflowOnly: boolean
): RebalancingResult {
  const freshCash = Math.max(0, Number.isFinite(freshCashRaw) ? freshCashRaw : 0);
  const driftBandPct = Math.max(0.5, Math.min(25, Number.isFinite(driftBandPctRaw) ? driftBandPctRaw : 5));
  const currentTotal = assets.reduce((sum, a) => sum + Math.max(0, a.currentValue || 0), 0);
  const targetSumPct = assets.reduce((sum, a) => sum + Math.max(0, a.targetPct || 0), 0);
  const postInflowTotal = currentTotal + freshCash;

  const normalizedTargets = assets.map((a) =>
    targetSumPct > 0 ? Math.max(0, a.targetPct || 0) / targetSumPct : 1 / Math.max(1, assets.length)
  );

  let maxAbsDriftPct = 0;
  let rebalanceTriggered = false;

  const baseInfo = assets.map((a, idx) => {
    const val = Math.max(0, a.currentValue || 0);
    const currentPct = currentTotal > 0 ? (val / currentTotal) * 100 : 0;
    const targetPct = normalizedTargets[idx] * 100;
    const driftPct = currentPct - targetPct;
    const breachesBand = currentTotal > 0 && Math.abs(driftPct) > driftBandPct;
    if (Math.abs(driftPct) > maxAbsDriftPct) maxAbsDriftPct = Math.abs(driftPct);
    if (breachesBand) rebalanceTriggered = true;
    return { asset: a, val, currentPct, targetPct, driftPct, breachesBand, targetValue: postInflowTotal * normalizedTargets[idx] };
  });

  // Compute buy/sell delta either via Full Rebalance or Inflow-Only allocation
  let deltas: number[];
  if (!inflowOnly) {
    deltas = baseInfo.map((item) => item.targetValue - item.val);
  } else {
    const shortfalls = baseInfo.map((item) => Math.max(0, item.targetValue - item.val));
    const totalShortfall = shortfalls.reduce((s, v) => s + v, 0);
    if (freshCash <= 0 || totalShortfall <= 0) {
      deltas = baseInfo.map(() => 0);
    } else {
      deltas = shortfalls.map((sf) => (sf / totalShortfall) * freshCash);
    }
  }

  const rows: RebalanceActionRow[] = baseInfo.map((item, idx) => {
    const rawDelta = deltas[idx];
    const rounded = Math.round(rawDelta);
    const actionType: 'Buy' | 'Sell' | 'Hold' =
      Math.abs(rounded) < 1 ? 'Hold' : rounded > 0 ? 'Buy' : 'Sell';
    const postActionValue = item.val + rawDelta;
    const postActionPct = postInflowTotal > 0 ? (postActionValue / postInflowTotal) * 100 : 0;
    return {
      id: item.asset.id,
      label: item.asset.label,
      currentValue: item.val,
      currentPct: item.currentPct,
      targetPct: item.targetPct,
      driftPct: item.driftPct,
      postActionValue,
      postActionPct,
      deltaAmount: rounded,
      actionType,
      breachesBand: item.breachesBand,
    };
  });

  return {
    currentTotal,
    postInflowTotal,
    targetSumPct,
    rebalanceTriggered,
    maxAbsDriftPct,
    inflowOnly,
    rows,
  };
}

// ---------------------------------------------------------------------------
// 6. Indian Mutual Fund Tax Estimator (Finance (No. 2) Act, 2024)
// ---------------------------------------------------------------------------

export type MfTaxClassification = 'equity' | 'debt' | 'hybrid-gold';

export const EQUITY_LTCG_EXEMPTION_LIMIT = 125000;
export const HEALTH_EDUCATION_CESS_PCT = 4;

export interface MfTaxInput {
  classification: MfTaxClassification;
  purchaseCost: number;
  redemptionValue: number;
  holdingMonths: number;
  slabRatePct: number;
  surchargePct: number;
  usedEquityExemption: number;
}

export interface MfTaxResult {
  classification: MfTaxClassification;
  gainType: 'STCG' | 'LTCG' | 'LOSS' | 'NONE';
  sectionLabel: string;
  grossGain: number;
  exemptionApplied: number;
  taxableGain: number;
  applicableRatePct: number;
  baseTax: number;
  surchargeAmount: number;
  cessAmount: number;
  totalTax: number;
  effectiveTaxOnGainPct: number;
  netPostTaxProceeds: number;
  ruleSummary: string;
}

export const DEFAULT_TAX_INPUTS: MfTaxInput = {
  classification: 'equity',
  purchaseCost: 500000,
  redemptionValue: 820000,
  holdingMonths: 18,
  slabRatePct: 30,
  surchargePct: 0,
  usedEquityExemption: 0,
};

export function calculateMutualFundTax(raw: MfTaxInput): MfTaxResult {
  const purchaseCost = Math.max(0, Number.isFinite(raw.purchaseCost) ? raw.purchaseCost : 0);
  const redemptionValue = Math.max(0, Number.isFinite(raw.redemptionValue) ? raw.redemptionValue : 0);
  const holdingMonths = Math.max(0, Math.round(Number.isFinite(raw.holdingMonths) ? raw.holdingMonths : 0));
  const slabRatePct = Math.max(0, Math.min(45, Number.isFinite(raw.slabRatePct) ? raw.slabRatePct : 30));
  const surchargePct = Math.max(0, Math.min(37, Number.isFinite(raw.surchargePct) ? raw.surchargePct : 0));
  const usedExemption = Math.max(
    0,
    Math.min(EQUITY_LTCG_EXEMPTION_LIMIT, Number.isFinite(raw.usedEquityExemption) ? raw.usedEquityExemption : 0)
  );

  const grossGain = redemptionValue - purchaseCost;

  let gainType: MfTaxResult['gainType'] = 'NONE';
  let sectionLabel = 'No taxable gain';
  let applicableRatePct = 0;
  let exemptionApplied = 0;
  let ruleSummary = 'Finance (No. 2) Act, 2024 (Redemptions on/after 23 July 2024)';

  if (grossGain < 0) {
    gainType = 'LOSS';
    if (raw.classification === 'equity') {
      sectionLabel = holdingMonths > 12 ? 'Long-term capital loss' : 'Short-term capital loss';
    } else if (raw.classification === 'debt') {
      sectionLabel = 'Short-term capital loss (Sec 50AA)';
    } else {
      sectionLabel = holdingMonths > 24 ? 'Long-term capital loss' : 'Short-term capital loss';
    }
  } else if (grossGain > 0) {
    if (raw.classification === 'equity') {
      if (holdingMonths > 12) {
        gainType = 'LTCG';
        sectionLabel = 'Section 112A';
        applicableRatePct = 12.5;
        const remainingExemption = Math.max(0, EQUITY_LTCG_EXEMPTION_LIMIT - usedExemption);
        exemptionApplied = Math.min(grossGain, remainingExemption);
        ruleSummary = 'Equity-oriented MF held >12 months: 12.5% LTCG above ₹1,25,000 FY exemption (Sec 112A).';
      } else {
        gainType = 'STCG';
        sectionLabel = 'Section 111A';
        applicableRatePct = 20;
        ruleSummary = 'Equity-oriented MF held ≤12 months: 20% flat STCG (Sec 111A).';
      }
    } else if (raw.classification === 'debt') {
      gainType = 'STCG';
      sectionLabel = 'Section 50AA';
      applicableRatePct = slabRatePct;
      ruleSummary = 'Specified debt mutual funds (Sec 50AA): deemed STCG taxed at applicable income slab rate.';
    } else {
      if (holdingMonths > 24) {
        gainType = 'LTCG';
        sectionLabel = 'Section 112';
        applicableRatePct = 12.5;
        ruleSummary = 'Non-equity hybrid / gold MF held >24 months: 12.5% LTCG without indexation (Sec 112).';
      } else {
        gainType = 'STCG';
        sectionLabel = 'Slab Rate (STCG)';
        applicableRatePct = slabRatePct;
        ruleSummary = 'Non-equity hybrid / gold MF held ≤24 months: STCG taxed at applicable income slab rate.';
      }
    }
  }

  const taxableGain = Math.max(0, grossGain - exemptionApplied);
  const baseTax = taxableGain * (applicableRatePct / 100);
  const surchargeAmount = baseTax * (surchargePct / 100);
  const cessAmount = (baseTax + surchargeAmount) * (HEALTH_EDUCATION_CESS_PCT / 100);
  const totalTax = baseTax + surchargeAmount + cessAmount;
  const effectiveTaxOnGainPct = grossGain > 0 ? (totalTax / grossGain) * 100 : 0;
  const netPostTaxProceeds = redemptionValue - totalTax;

  return {
    classification: raw.classification,
    gainType,
    sectionLabel,
    grossGain,
    exemptionApplied,
    taxableGain,
    applicableRatePct,
    baseTax,
    surchargeAmount,
    cessAmount,
    totalTax,
    effectiveTaxOnGainPct,
    netPostTaxProceeds,
    ruleSummary,
  };
}
