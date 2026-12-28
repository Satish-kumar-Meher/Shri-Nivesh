import { calculateAbsoluteReturn, calculateCagr, calculateXirr, diffDaysIso, type CashFlow } from './mfReturns';

// ---------------------------------------------------------------------------
// 1. SIP, Lumpsum & Goal Calculator
// ---------------------------------------------------------------------------

export interface SipLumpsumInput {
  monthlySip: number;
  initialLumpsum: number;
  annualReturnPct: number;
  years: number;
  annualStepUpPct?: number;
  inflationPct?: number;
  targetCorpus?: number;
}

export interface SipYearlyRow {
  year: number;
  annualSip: number;
  totalInvested: number;
  estimatedGains: number;
  futureValue: number;
  realValue: number;
}

export interface SipLumpsumResult {
  totalInvested: number;
  estimatedGains: number;
  futureValue: number;
  realFutureValue: number;
  lumpsumFutureValue: number;
  sipFutureValue: number;
  targetCorpus: number | null;
  goalSurplusOrShortfall: number | null;
  requiredMonthlySip: number | null;
  monthlyRatePct: number;
  yearlySchedule: SipYearlyRow[];
}

export function simulateSipAndLumpsum(input: SipLumpsumInput): SipLumpsumResult {
  const monthlySip = Math.max(0, Number.isFinite(input.monthlySip) ? input.monthlySip : 0);
  const initialLumpsum = Math.max(0, Number.isFinite(input.initialLumpsum) ? input.initialLumpsum : 0);
  const annualReturnPct = Number.isFinite(input.annualReturnPct) ? input.annualReturnPct : 0;
  const years = Math.max(0, Math.min(60, Number.isFinite(input.years) ? Math.round(input.years) : 0));
  const stepUpPct = Math.max(0, Math.min(50, Number.isFinite(input.annualStepUpPct ?? 0) ? (input.annualStepUpPct ?? 0) : 0));
  const inflationPct = Math.max(0, Math.min(25, Number.isFinite(input.inflationPct ?? 0) ? (input.inflationPct ?? 0) : 0));
  const targetCorpus =
    input.targetCorpus !== undefined && Number.isFinite(input.targetCorpus) && input.targetCorpus > 0
      ? input.targetCorpus
      : null;

  // Monthly effective compounding rate from annual nominal rate (standard Indian MF calculators use r/12)
  const monthlyRate = annualReturnPct / 100 / 12;
  const yearlySchedule: SipYearlyRow[] = [];

  let lumpsumBal = initialLumpsum;
  let sipBal = 0;
  let totalInvested = initialLumpsum;
  let currentSip = monthlySip;

  for (let y = 1; y <= years; y += 1) {
    let yearSipContributed = 0;
    for (let m = 1; m <= 12; m += 1) {
      // Annuity-due: contribution made at start of month, earns full month's return
      sipBal = (sipBal + currentSip) * (1 + monthlyRate);
      lumpsumBal = lumpsumBal * (1 + monthlyRate);
      yearSipContributed += currentSip;
      totalInvested += currentSip;
    }
    const fv = Math.max(0, lumpsumBal + sipBal);
    const inflationFactor = Math.pow(1 + inflationPct / 100, y);
    yearlySchedule.push({
      year: y,
      annualSip: yearSipContributed,
      totalInvested,
      estimatedGains: fv - totalInvested,
      futureValue: fv,
      realValue: inflationFactor > 0 ? fv / inflationFactor : fv,
    });
    currentSip = currentSip * (1 + stepUpPct / 100);
  }

  const futureValue = years === 0 ? initialLumpsum : Math.max(0, lumpsumBal + sipBal);
  const estimatedGains = futureValue - totalInvested;
  const realFutureValue =
    years === 0
      ? initialLumpsum
      : futureValue / Math.pow(1 + inflationPct / 100, years);

  let requiredMonthlySip: number | null = null;
  let goalSurplusOrShortfall: number | null = null;
  if (targetCorpus !== null) {
    goalSurplusOrShortfall = futureValue - targetCorpus;
    if (years > 0) {
      const remainingTarget = Math.max(0, targetCorpus - lumpsumBal);
      if (remainingTarget === 0) {
        requiredMonthlySip = 0;
      } else {
        // Compute future value of ₹1 initial monthly SIP with same step-up and monthly rate
        let unitBal = 0;
        let unitSip = 1;
        for (let y = 1; y <= years; y += 1) {
          for (let m = 1; m <= 12; m += 1) {
            unitBal = (unitBal + unitSip) * (1 + monthlyRate);
          }
          unitSip *= 1 + stepUpPct / 100;
        }
        requiredMonthlySip = unitBal > 0 ? remainingTarget / unitBal : remainingTarget / (years * 12);
      }
    }
  }

  return {
    totalInvested,
    estimatedGains,
    futureValue,
    realFutureValue,
    lumpsumFutureValue: Math.max(0, lumpsumBal),
    sipFutureValue: Math.max(0, sipBal),
    targetCorpus,
    goalSurplusOrShortfall,
    requiredMonthlySip,
    monthlyRatePct: monthlyRate * 100,
    yearlySchedule,
  };
}

// ---------------------------------------------------------------------------
// 2. Retirement Planner & SWP Longevity
// ---------------------------------------------------------------------------

export interface RetirementInput {
  currentAge: number;
  retirementAge: number;
  lifeExpectancy: number;
  currentMonthlyExpenses: number;
  inflationPct: number;
  preRetirementReturnPct: number;
  postRetirementReturnPct: number;
  existingCorpus: number;
  existingMonthlySip: number;
  annualStepUpPct?: number;
}

export interface RetirementTimelineRow {
  age: number;
  phase: 'Accumulation' | 'Withdrawal';
  annualExpense: number;
  startingCorpus: number;
  endingCorpus: number;
}

export interface RetirementResult {
  yearsToRetire: number;
  retirementYears: number;
  futureMonthlyExpenses: number;
  requiredCorpus: number;
  projectedExistingCorpus: number;
  retirementGap: number; // positive = shortfall, negative = surplus
  requiredAdditionalMonthlySip: number;
  exhaustionAge: number | null;
  timeline: RetirementTimelineRow[];
  isValid: boolean;
  validationMessage: string | null;
}

export function calculateRetirementPlan(input: RetirementInput): RetirementResult {
  const currentAge = Math.round(input.currentAge);
  const retirementAge = Math.round(input.retirementAge);
  const lifeExpectancy = Math.round(input.lifeExpectancy);
  const monthlyExpense = Math.max(0, input.currentMonthlyExpenses);
  const inflation = Math.max(0, input.inflationPct) / 100;
  const preRate = input.preRetirementReturnPct / 100;
  const postRate = input.postRetirementReturnPct / 100;
  const existingCorpus = Math.max(0, input.existingCorpus);
  const existingSip = Math.max(0, input.existingMonthlySip);
  const stepUp = Math.max(0, input.annualStepUpPct ?? 0) / 100;

  if (retirementAge <= currentAge || lifeExpectancy <= retirementAge) {
    return {
      yearsToRetire: 0,
      retirementYears: 0,
      futureMonthlyExpenses: monthlyExpense,
      requiredCorpus: 0,
      projectedExistingCorpus: existingCorpus,
      retirementGap: 0,
      requiredAdditionalMonthlySip: 0,
      exhaustionAge: null,
      timeline: [],
      isValid: false,
      validationMessage: 'Ensure Retirement Age > Current Age and Life Expectancy > Retirement Age.',
    };
  }

  const yearsToRetire = retirementAge - currentAge;
  const retirementYears = lifeExpectancy - retirementAge;

  // Future monthly expense at retirement start
  const futureMonthlyExpenses = monthlyExpense * Math.pow(1 + inflation, yearsToRetire);
  const firstYearAnnualExpense = futureMonthlyExpenses * 12;

  // Present value of inflation-adjusted annual withdrawals at retirement start (annuity-due)
  let requiredCorpus = 0;
  const realPostReturn = (1 + postRate) / (1 + inflation) - 1;
  if (Math.abs(realPostReturn) < 1e-8) {
    requiredCorpus = firstYearAnnualExpense * retirementYears;
  } else {
    requiredCorpus =
      firstYearAnnualExpense *
      ((1 - Math.pow(1 + realPostReturn, -retirementYears)) / realPostReturn) *
      (1 + realPostReturn);
  }

  // Project existing corpus + existing SIP until retirement
  const timeline: RetirementTimelineRow[] = [];
  let accumBal = existingCorpus;
  let sipAmt = existingSip;
  const preMonthly = preRate / 12;

  for (let y = 1; y <= yearsToRetire; y += 1) {
    const startBal = accumBal;
    for (let m = 1; m <= 12; m += 1) {
      accumBal = (accumBal + sipAmt) * (1 + preMonthly);
    }
    timeline.push({
      age: currentAge + y,
      phase: 'Accumulation',
      annualExpense: 0,
      startingCorpus: startBal,
      endingCorpus: Math.max(0, accumBal),
    });
    sipAmt *= 1 + stepUp;
  }

  const projectedExistingCorpus = Math.max(0, accumBal);
  const retirementGap = requiredCorpus - projectedExistingCorpus;

  // Solve required additional monthly SIP (with same step-up)
  let requiredAdditionalMonthlySip = 0;
  if (retirementGap > 0) {
    let unitBal = 0;
    let unitSip = 1;
    for (let y = 1; y <= yearsToRetire; y += 1) {
      for (let m = 1; m <= 12; m += 1) {
        unitBal = (unitBal + unitSip) * (1 + preMonthly);
      }
      unitSip *= 1 + stepUp;
    }
    requiredAdditionalMonthlySip = unitBal > 0 ? retirementGap / unitBal : 0;
  }

  // Post-retirement withdrawal projection using projected existing corpus (to show real longevity)
  let drawBal = projectedExistingCorpus;
  let annualDraw = firstYearAnnualExpense;
  let exhaustionAge: number | null = null;

  for (let y = 1; y <= retirementYears; y += 1) {
    const startBal = drawBal;
    const afterWithdraw = Math.max(0, drawBal - annualDraw);
    if (drawBal <= annualDraw && exhaustionAge === null) {
      exhaustionAge = retirementAge + y - 1;
    }
    drawBal = afterWithdraw * (1 + postRate);
    timeline.push({
      age: retirementAge + y,
      phase: 'Withdrawal',
      annualExpense: annualDraw,
      startingCorpus: startBal,
      endingCorpus: Math.max(0, drawBal),
    });
    annualDraw *= 1 + inflation;
  }

  return {
    yearsToRetire,
    retirementYears,
    futureMonthlyExpenses,
    requiredCorpus: Math.max(0, requiredCorpus),
    projectedExistingCorpus,
    retirementGap,
    requiredAdditionalMonthlySip,
    exhaustionAge,
    timeline,
    isValid: true,
    validationMessage: null,
  };
}

// ---------------------------------------------------------------------------
// 3. Loan EMI & Prepayment Calculator
// ---------------------------------------------------------------------------

export type PaymentFrequency = 'monthly' | 'quarterly' | 'biweekly';

export interface LoanEmiInput {
  principal: number;
  annualInterestRatePct: number;
  tenureYears: number;
  frequency?: PaymentFrequency;
  extraMonthlyPayment?: number;
  lumpsumPrepayment?: number;
  prepaymentMonth?: number;
}

export interface AmortizationRow {
  period: number;
  openingBalance: number;
  payment: number;
  principalPaid: number;
  interestPaid: number;
  prepayment: number;
  closingBalance: number;
  baselineBalance: number;
}

export interface LoanEmiResult {
  periodicPayment: number;
  paymentsPerYear: number;
  baselinePeriods: number;
  baselineTotalInterest: number;
  baselineTotalPayable: number;
  prepaidPeriods: number;
  prepaidTotalInterest: number;
  prepaidTotalPayable: number;
  interestSaved: number;
  periodsSaved: number;
  monthsSaved: number;
  schedule: AmortizationRow[];
}

export function calculateLoanEmi(input: LoanEmiInput): LoanEmiResult {
  const principal = Math.max(0, Number.isFinite(input.principal) ? input.principal : 0);
  const annualRate = Math.max(0, Number.isFinite(input.annualInterestRatePct) ? input.annualInterestRatePct : 0) / 100;
  const tenureYears = Math.max(0, Math.min(50, Number.isFinite(input.tenureYears) ? input.tenureYears : 0));
  const frequency: PaymentFrequency = input.frequency ?? 'monthly';
  const paymentsPerYear = frequency === 'quarterly' ? 4 : frequency === 'biweekly' ? 26 : 12;
  const extraPerMonth = Math.max(0, Number.isFinite(input.extraMonthlyPayment ?? 0) ? (input.extraMonthlyPayment ?? 0) : 0);
  const extraPerPeriod = (extraPerMonth * 12) / paymentsPerYear;
  const lumpsumPrepay = Math.max(0, Number.isFinite(input.lumpsumPrepayment ?? 0) ? (input.lumpsumPrepayment ?? 0) : 0);
  const prepayPeriodTarget = Math.max(
    1,
    Math.round(((input.prepaymentMonth ?? 12) / 12) * paymentsPerYear)
  );

  const n = Math.round(tenureYears * paymentsPerYear);
  if (principal <= 0 || n <= 0) {
    return {
      periodicPayment: 0,
      paymentsPerYear,
      baselinePeriods: 0,
      baselineTotalInterest: 0,
      baselineTotalPayable: 0,
      prepaidPeriods: 0,
      prepaidTotalInterest: 0,
      prepaidTotalPayable: 0,
      interestSaved: 0,
      periodsSaved: 0,
      monthsSaved: 0,
      schedule: [],
    };
  }

  const r = annualRate / paymentsPerYear;
  const periodicPayment =
    r === 0
      ? principal / n
      : (principal * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);

  // Baseline amortization
  let baseBal = principal;
  let baselineTotalInterest = 0;
  const baseBalances: number[] = [];
  for (let p = 1; p <= n && baseBal > 0.01; p += 1) {
    const interest = baseBal * r;
    const princ = Math.min(baseBal, periodicPayment - interest);
    baselineTotalInterest += interest;
    baseBal = Math.max(0, baseBal - princ);
    baseBalances.push(baseBal);
  }
  const baselinePeriods = baseBalances.length;

  // Prepaid amortization
  let prepBal = principal;
  let prepaidTotalInterest = 0;
  const schedule: AmortizationRow[] = [];

  for (let p = 1; p <= n && prepBal > 0.01; p += 1) {
    const opening = prepBal;
    const interest = prepBal * r;
    const regularPrinc = Math.min(prepBal, Math.max(0, periodicPayment - interest));
    let extra = extraPerPeriod;
    if (lumpsumPrepay > 0 && p === prepayPeriodTarget) {
      extra += lumpsumPrepay;
    }
    const actualPrepay = Math.min(Math.max(0, prepBal - regularPrinc), extra);
    const totalPrinc = regularPrinc + actualPrepay;
    prepBal = Math.max(0, prepBal - totalPrinc);
    prepaidTotalInterest += interest;

    schedule.push({
      period: p,
      openingBalance: opening,
      payment: interest + regularPrinc,
      principalPaid: regularPrinc,
      interestPaid: interest,
      prepayment: actualPrepay,
      closingBalance: prepBal,
      baselineBalance: baseBalances[p - 1] ?? 0,
    });
  }

  const prepaidPeriods = schedule.length;
  const periodsSaved = Math.max(0, baselinePeriods - prepaidPeriods);
  const monthsSaved = Math.round((periodsSaved * 12) / paymentsPerYear);

  return {
    periodicPayment,
    paymentsPerYear,
    baselinePeriods,
    baselineTotalInterest,
    baselineTotalPayable: principal + baselineTotalInterest,
    prepaidPeriods,
    prepaidTotalInterest,
    prepaidTotalPayable: principal + prepaidTotalInterest,
    interestSaved: Math.max(0, baselineTotalInterest - prepaidTotalInterest),
    periodsSaved,
    monthsSaved,
    schedule,
  };
}

// ---------------------------------------------------------------------------
// 4. Needs-Based Life Cover Calculator
// ---------------------------------------------------------------------------

export interface LifeCoverInput {
  annualIncome: number;
  yearsIncomeReplacement: number;
  annualHouseholdExpenses: number;
  outstandingLoans: number;
  dependantsRequirement: number;
  futureGoals: number;
  existingLifeCover: number;
  existingFinancialAssets: number;
}

export interface LifeCoverResult {
  incomeReplacementNeed: number;
  householdExpensesNeed: number;
  outstandingLoans: number;
  dependantsRequirement: number;
  futureGoals: number;
  totalRequiredProtection: number;
  existingProtection: number;
  coverageGap: number; // positive = additional cover needed, 0 or negative = covered
  breakdown: { label: string; amount: number; kind: 'need' | 'offset' }[];
}

export function calculateLifeCoverNeed(input: LifeCoverInput): LifeCoverResult {
  const annualIncome = Math.max(0, input.annualIncome);
  const years = Math.max(0, Math.min(50, input.yearsIncomeReplacement));
  const household = Math.max(0, input.annualHouseholdExpenses);
  const loans = Math.max(0, input.outstandingLoans);
  const dependants = Math.max(0, input.dependantsRequirement);
  const goals = Math.max(0, input.futureGoals);
  const existingCover = Math.max(0, input.existingLifeCover);
  const existingAssets = Math.max(0, input.existingFinancialAssets);

  // Use the higher of direct income replacement OR household living need over replacement horizon
  // so we never double-count living expenses out of the same income pool.
  const incomeReplacementNeed = annualIncome * years;
  const householdExpensesNeed = household * years;
  const chosenSupportNeed = Math.max(incomeReplacementNeed, householdExpensesNeed);

  const totalRequiredProtection = chosenSupportNeed + loans + dependants + goals;
  const existingProtection = existingCover + existingAssets;
  const coverageGap = totalRequiredProtection - existingProtection;

  return {
    incomeReplacementNeed,
    householdExpensesNeed,
    outstandingLoans: loans,
    dependantsRequirement: dependants,
    futureGoals: goals,
    totalRequiredProtection,
    existingProtection,
    coverageGap,
    breakdown: [
      {
        label:
          incomeReplacementNeed >= householdExpensesNeed
            ? `Income replacement (${years} yrs)`
            : `Household expenses (${years} yrs)`,
        amount: chosenSupportNeed,
        kind: 'need',
      },
      { label: 'Outstanding loans', amount: loans, kind: 'need' },
      { label: "Dependants' support", amount: dependants, kind: 'need' },
      { label: 'Future life goals', amount: goals, kind: 'need' },
      { label: 'Existing life cover', amount: -existingCover, kind: 'offset' },
      { label: 'Existing financial assets', amount: -existingAssets, kind: 'offset' },
    ],
  };
}

// ---------------------------------------------------------------------------
// 5. ROI, CAGR & XIRR Calculator
// ---------------------------------------------------------------------------

export interface RoiCagrInput {
  initialCost: number;
  finalValue: number;
  startDateIso: string;
  endDateIso: string;
  additionalCashFlows?: CashFlow[];
}

export interface RoiCagrResult {
  totalInvested: number;
  finalValue: number;
  profitLoss: number;
  roiPct: number | null;
  cagrPct: number | null;
  xirrPct: number | null;
  durationDays: number;
  durationYears: number;
  useXirrRecommended: boolean;
  isValidDuration: boolean;
  validationMessage: string | null;
}

export function calculateRoiAndCagr(input: RoiCagrInput): RoiCagrResult {
  const initialCost = Math.max(0, Number.isFinite(input.initialCost) ? input.initialCost : 0);
  const finalValue = Math.max(0, Number.isFinite(input.finalValue) ? input.finalValue : 0);
  const extra = (input.additionalCashFlows ?? []).filter(
    (cf) => cf.date && Number.isFinite(cf.amount) && cf.amount !== 0
  );
  const useXirrRecommended = extra.length > 0;

  if (!input.startDateIso || !input.endDateIso) {
    return {
      totalInvested: initialCost,
      finalValue,
      profitLoss: finalValue - initialCost,
      roiPct: null,
      cagrPct: null,
      xirrPct: null,
      durationDays: 0,
      durationYears: 0,
      useXirrRecommended,
      isValidDuration: false,
      validationMessage: 'Provide both investment start and end dates.',
    };
  }

  const durationDays = diffDaysIso(input.startDateIso, input.endDateIso);
  if (durationDays <= 0) {
    return {
      totalInvested: initialCost,
      finalValue,
      profitLoss: finalValue - initialCost,
      roiPct: null,
      cagrPct: null,
      xirrPct: null,
      durationDays,
      durationYears: 0,
      useXirrRecommended,
      isValidDuration: false,
      validationMessage: 'End date must be after the start date.',
    };
  }

  const durationYears = durationDays / 365.25;
  const extraInvested = extra.reduce((s, c) => (c.amount < 0 ? s + Math.abs(c.amount) : s), 0);
  const extraWithdrawn = extra.reduce((s, c) => (c.amount > 0 ? s + c.amount : s), 0);
  const totalInvested = initialCost + extraInvested;
  const totalOutValue = finalValue + extraWithdrawn;
  const profitLoss = totalOutValue - totalInvested;
  const roiPct = totalInvested > 0 ? calculateAbsoluteReturn(totalInvested, totalOutValue) : null;

  // Strictly refuse CAGR when irregular additional cash flows exist
  const cagrPct =
    !useXirrRecommended && initialCost > 0 && finalValue > 0
      ? calculateCagr(initialCost, finalValue, input.startDateIso, input.endDateIso)
      : null;

  let xirrPct: number | null = null;
  if (totalInvested > 0 && totalOutValue >= 0) {
    const flows: CashFlow[] = [
      ...(initialCost > 0 ? [{ date: input.startDateIso, amount: -initialCost }] : []),
      ...extra,
      { date: input.endDateIso, amount: finalValue },
    ];
    xirrPct = calculateXirr(flows);
  }

  return {
    totalInvested,
    finalValue,
    profitLoss,
    roiPct,
    cagrPct,
    xirrPct,
    durationDays,
    durationYears,
    useXirrRecommended,
    isValidDuration: true,
    validationMessage: null,
  };
}

// ---------------------------------------------------------------------------
// 6. NPV Calculator
// ---------------------------------------------------------------------------

export interface NpvInput {
  initialInvestment: number; // positive outlay entered by user
  discountRatePct: number; // annual %
  frequency: 'annual' | 'monthly';
  futureCashFlows: number[];
}

export interface NpvPeriodRow {
  period: number;
  cashFlow: number;
  discountFactor: number;
  presentValue: number;
  cumulativePv: number;
}

export interface NpvResult {
  npv: number;
  totalCashInflows: number;
  totalPresentValueOfInflows: number;
  profitabilityIndex: number | null;
  periodicDiscountRatePct: number;
  rows: NpvPeriodRow[];
  decision: 'Positive NPV' | 'Negative NPV' | 'Break-even';
}

export function calculateNpvAnalysis(input: NpvInput): NpvResult {
  const initial = Math.max(0, Number.isFinite(input.initialInvestment) ? input.initialInvestment : 0);
  const annualRate = Number.isFinite(input.discountRatePct) ? input.discountRatePct : 0;
  const r = input.frequency === 'monthly' ? annualRate / 100 / 12 : annualRate / 100;

  let totalInflows = 0;
  let totalPv = 0;
  let cumulativePv = -initial;

  const rows: NpvPeriodRow[] = input.futureCashFlows.map((rawCf, idx) => {
    const period = idx + 1;
    const cf = Number.isFinite(rawCf) ? rawCf : 0;
    const denom = Math.pow(1 + r, period);
    const discountFactor = denom > 0 && Number.isFinite(denom) ? 1 / denom : 0;
    const pv = cf * discountFactor;
    totalInflows += cf;
    totalPv += pv;
    cumulativePv += pv;
    return {
      period,
      cashFlow: cf,
      discountFactor,
      presentValue: pv,
      cumulativePv,
    };
  });

  const npv = totalPv - initial;
  const profitabilityIndex = initial > 0 ? totalPv / initial : null;
  const decision: NpvResult['decision'] =
    npv > 0.01 ? 'Positive NPV' : npv < -0.01 ? 'Negative NPV' : 'Break-even';

  return {
    npv,
    totalCashInflows: totalInflows,
    totalPresentValueOfInflows: totalPv,
    profitabilityIndex,
    periodicDiscountRatePct: r * 100,
    rows,
    decision,
  };
}

// ---------------------------------------------------------------------------
// 7. Standalone SWP Calculator
// ---------------------------------------------------------------------------

export interface SwpInput {
  initialCorpus: number;
  monthlyWithdrawal: number;
  annualReturnPct: number;
  years: number;
  annualIncreasePct?: number;
}

export interface SwpYearlyRow {
  year: number;
  annualWithdrawn: number;
  totalWithdrawn: number;
  interestEarned: number;
  endingBalance: number;
}

export interface SwpResult {
  totalWithdrawn: number;
  totalInterestEarned: number;
  endingBalance: number;
  monthsLasted: number;
  targetMonths: number;
  exhausted: boolean;
  exhaustionYear: number | null;
  exhaustionMonth: number | null;
  yearlySchedule: SwpYearlyRow[];
}

export function calculateSwpPlan(input: SwpInput): SwpResult {
  const initialCorpus = Math.max(0, Number.isFinite(input.initialCorpus) ? input.initialCorpus : 0);
  const baseWithdrawal = Math.max(0, Number.isFinite(input.monthlyWithdrawal) ? input.monthlyWithdrawal : 0);
  const annualReturnPct = Number.isFinite(input.annualReturnPct) ? input.annualReturnPct : 0;
  const years = Math.max(1, Math.min(50, Math.round(Number.isFinite(input.years) ? input.years : 1)));
  const annualIncreasePct = Math.max(
    0,
    Math.min(20, Number.isFinite(input.annualIncreasePct ?? 0) ? (input.annualIncreasePct ?? 0) : 0)
  );

  const monthlyRate = annualReturnPct / 100 / 12;
  const targetMonths = years * 12;

  let balance = initialCorpus;
  let currentWithdrawal = baseWithdrawal;
  let totalWithdrawn = 0;
  let totalInterestEarned = 0;
  let monthsLasted = 0;
  let exhausted = false;
  let exhaustionYear: number | null = null;
  let exhaustionMonth: number | null = null;
  const yearlySchedule: SwpYearlyRow[] = [];

  for (let y = 1; y <= years; y += 1) {
    let yearWithdrawn = 0;
    let yearInterest = 0;

    for (let m = 1; m <= 12; m += 1) {
      if (balance <= 0.01) {
        if (!exhausted) {
          exhausted = true;
          exhaustionYear = y;
          exhaustionMonth = (y - 1) * 12 + m;
        }
        continue;
      }

      const interest = balance * monthlyRate;
      balance += interest;
      yearInterest += interest;
      totalInterestEarned += interest;

      if (balance <= currentWithdrawal) {
        yearWithdrawn += balance;
        totalWithdrawn += balance;
        balance = 0;
        monthsLasted += 1;
        if (!exhausted) {
          exhausted = true;
          exhaustionYear = y;
          exhaustionMonth = (y - 1) * 12 + m;
        }
      } else {
        balance -= currentWithdrawal;
        yearWithdrawn += currentWithdrawal;
        totalWithdrawn += currentWithdrawal;
        monthsLasted += 1;
      }
    }

    yearlySchedule.push({
      year: y,
      annualWithdrawn: yearWithdrawn,
      totalWithdrawn,
      interestEarned: yearInterest,
      endingBalance: Math.max(0, balance),
    });

    currentWithdrawal *= 1 + annualIncreasePct / 100;
  }

  return {
    totalWithdrawn,
    totalInterestEarned,
    endingBalance: Math.max(0, balance),
    monthsLasted,
    targetMonths,
    exhausted,
    exhaustionYear,
    exhaustionMonth,
    yearlySchedule,
  };
}

