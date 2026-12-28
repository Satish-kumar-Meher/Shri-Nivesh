import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateLifeCoverNeed,
  calculateLoanEmi,
  calculateNpvAnalysis,
  calculateRetirementPlan,
  calculateRoiAndCagr,
  calculateSwpPlan,
  simulateSipAndLumpsum,
} from './financialCalculators';

test('SIP/Lumpsum handles zero return, step-up, and goal required SIP accurately', () => {
  const zero = simulateSipAndLumpsum({
    monthlySip: 10000,
    initialLumpsum: 50000,
    annualReturnPct: 0,
    years: 5,
  });
  assert.equal(zero.totalInvested, 50000 + 10000 * 60);
  assert.ok(Math.abs(zero.futureValue - zero.totalInvested) < 1e-6);
  assert.ok(Math.abs(zero.estimatedGains) < 1e-6);

  const goal = simulateSipAndLumpsum({
    monthlySip: 10000,
    initialLumpsum: 0,
    annualReturnPct: 12,
    years: 10,
    targetCorpus: 5000000,
  });
  assert.ok(goal.requiredMonthlySip !== null && goal.requiredMonthlySip > 10000);
  // Feeding requiredMonthlySip back into simulator should match targetCorpus precisely
  const verify = simulateSipAndLumpsum({
    monthlySip: goal.requiredMonthlySip!,
    initialLumpsum: 0,
    annualReturnPct: 12,
    years: 10,
  });
  assert.ok(Math.abs(verify.futureValue - 5000000) < 1);
});

test('Retirement planner handles realPostReturn === 0 (return === inflation) cleanly', () => {
  const res = calculateRetirementPlan({
    currentAge: 30,
    retirementAge: 60,
    lifeExpectancy: 85,
    currentMonthlyExpenses: 50000,
    inflationPct: 6,
    preRetirementReturnPct: 11,
    postRetirementReturnPct: 6, // equals inflation -> realPostReturn = 0
    existingCorpus: 500000,
    existingMonthlySip: 15000,
  });
  assert.equal(res.isValid, true);
  assert.equal(res.yearsToRetire, 30);
  assert.equal(res.retirementYears, 25);
  assert.ok(Math.abs(res.requiredCorpus - res.futureMonthlyExpenses * 12 * 25) < 1);

  const badAges = calculateRetirementPlan({
    currentAge: 60,
    retirementAge: 55,
    lifeExpectancy: 85,
    currentMonthlyExpenses: 50000,
    inflationPct: 6,
    preRetirementReturnPct: 11,
    postRetirementReturnPct: 7,
    existingCorpus: 0,
    existingMonthlySip: 0,
  });
  assert.equal(badAges.isValid, false);
});

test('Loan EMI handles 0% interest and prepayment interest savings properly', () => {
  const zeroRate = calculateLoanEmi({
    principal: 1200000,
    annualInterestRatePct: 0,
    tenureYears: 10,
  });
  assert.ok(Math.abs(zeroRate.periodicPayment - 10000) < 1e-6);
  assert.equal(zeroRate.baselineTotalInterest, 0);

  const prepaid = calculateLoanEmi({
    principal: 5000000,
    annualInterestRatePct: 8.5,
    tenureYears: 20,
    extraMonthlyPayment: 10000,
    lumpsumPrepayment: 500000,
    prepaymentMonth: 24,
  });
  assert.ok(prepaid.interestSaved > 0);
  assert.ok(prepaid.monthsSaved > 0);
  assert.ok(prepaid.prepaidPeriods < prepaid.baselinePeriods);
});

test('Life Cover avoids double counting income replacement vs household expenses', () => {
  const res = calculateLifeCoverNeed({
    annualIncome: 1500000,
    yearsIncomeReplacement: 15,
    annualHouseholdExpenses: 800000,
    outstandingLoans: 4000000,
    dependantsRequirement: 2000000,
    futureGoals: 5000000,
    existingLifeCover: 10000000,
    existingFinancialAssets: 3500000,
  });
  // Higher of 15L*15 = 2.25Cr vs 8L*15 = 1.2Cr is 2.25Cr
  assert.equal(res.totalRequiredProtection, 22500000 + 4000000 + 2000000 + 5000000);
  assert.equal(res.coverageGap, 33500000 - 13500000);
});

test('ROI/CAGR refuses zero/negative durations and withholds CAGR on irregular cash flows', () => {
  const badDur = calculateRoiAndCagr({
    initialCost: 100000,
    finalValue: 120000,
    startDateIso: '2025-05-01',
    endDateIso: '2025-05-01',
  });
  assert.equal(badDur.isValidDuration, false);

  const exact = calculateRoiAndCagr({
    initialCost: 100000,
    finalValue: 121000,
    startDateIso: '2024-01-01',
    endDateIso: '2026-01-01',
  });
  assert.ok(exact.roiPct !== null && Math.abs(exact.roiPct - 21) < 1e-6);
  assert.ok(exact.cagrPct !== null && Math.abs(exact.cagrPct - 10) < 0.05);

  const irregular = calculateRoiAndCagr({
    initialCost: 100000,
    finalValue: 175000,
    startDateIso: '2024-01-01',
    endDateIso: '2026-01-01',
    additionalCashFlows: [{ date: '2025-01-01', amount: -50000 }],
  });
  assert.equal(irregular.useXirrRecommended, true);
  assert.equal(irregular.cagrPct, null);
  assert.ok(irregular.xirrPct !== null);
});

test('NPV handles discount rates, negative cash flows, and monthly frequency accurately', () => {
  const res = calculateNpvAnalysis({
    initialInvestment: 100000,
    discountRatePct: 10,
    frequency: 'annual',
    futureCashFlows: [40000, 40000, 40000],
  });
  // PV = 40000/1.1 + 40000/1.21 + 40000/1.331 = 99474.08
  assert.ok(Math.abs(res.totalPresentValueOfInflows - 99474.08) < 0.5);
  assert.equal(res.decision, 'Negative NPV');

  const negFlow = calculateNpvAnalysis({
    initialInvestment: 50000,
    discountRatePct: 0,
    frequency: 'monthly',
    futureCashFlows: [30000, -10000, 40000],
  });
  assert.equal(negFlow.npv, 10000);
  assert.equal(negFlow.decision, 'Positive NPV');
});

test('SWP plan enforces non-negative floor and detects exhaustion month accurately', () => {
  const zeroRate = calculateSwpPlan({
    initialCorpus: 120000,
    monthlyWithdrawal: 10000,
    annualReturnPct: 0,
    years: 2,
  });
  assert.equal(zeroRate.exhausted, true);
  assert.equal(zeroRate.monthsLasted, 12);
  assert.equal(zeroRate.totalWithdrawn, 120000);
  assert.equal(zeroRate.endingBalance, 0);

  const sustainable = calculateSwpPlan({
    initialCorpus: 10000000,
    monthlyWithdrawal: 40000,
    annualReturnPct: 8,
    years: 20,
    annualIncreasePct: 0,
  });
  assert.equal(sustainable.exhausted, false);
  assert.ok(sustainable.endingBalance > 10000000);
  assert.equal(sustainable.totalWithdrawn, 40000 * 240);
});

