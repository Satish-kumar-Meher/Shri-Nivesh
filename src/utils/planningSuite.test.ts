import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_PLANNING_GOALS,
  DEFAULT_REBALANCE_ASSETS,
  DEFAULT_STRESS_INPUTS,
  DEFAULT_TAX_INPUTS,
  buildSwpSustainabilityMatrix,
  calculateAssetAllocation,
  calculateGoalFunding,
  calculateMultiGoalSummary,
  calculateMutualFundTax,
  calculateRebalancing,
  runRetirementStressTest,
} from './planningSuite';

test('calculateGoalFunding matches exact inflation-adjusted annuity-due SIP math', () => {
  const result = calculateGoalFunding(DEFAULT_PLANNING_GOALS[0]);
  assert.equal(Math.round(result.futureTarget), 7554510);
  assert.equal(Math.round(result.fvExistingSavings), 1558390);
  assert.equal(Math.round(result.requiredMonthlySip), 18607);
  assert.equal(result.series.length, 12);

  const summary = calculateMultiGoalSummary(DEFAULT_PLANNING_GOALS);
  assert.equal(summary.activeCount, 2);
  assert.ok(summary.combinedMonthlySip > result.requiredMonthlySip);
  assert.ok(summary.combinedFutureCost > result.futureTarget);
});

test('runRetirementStressTest is deterministic across repeated seeded runs', () => {
  const r1 = runRetirementStressTest(DEFAULT_STRESS_INPUTS);
  const r2 = runRetirementStressTest(DEFAULT_STRESS_INPUTS);
  assert.equal(r1.survivalRatePct, r2.survivalRatePct);
  assert.equal(r1.p10FinalCorpus, r2.p10FinalCorpus);
  assert.equal(r1.p50FinalCorpus, r2.p50FinalCorpus);
  assert.equal(r1.scenarios.length, 5);
  assert.equal(r1.modelVolatilityPct, 10.3);
  assert.ok(
    r1.baseCorpusAtRetirement > 100000000 && r1.baseCorpusAtRetirement < 125000000,
    `Expected realistic corpus around ₹11 Cr, got ₹${Math.round(r1.baseCorpusAtRetirement)}`
  );
  assert.ok(r1.p90FinalCorpus >= r1.p50FinalCorpus && r1.p50FinalCorpus >= r1.p10FinalCorpus);
});

test('buildSwpSustainabilityMatrix produces expected 6x5 survival grid', () => {
  const matrix = buildSwpSustainabilityMatrix(10000000, 6, 30);
  assert.equal(matrix.length, 6);
  assert.equal(matrix[0].cells.length, 5);
  // 3% SWR at 12% return must survive 30+ years
  assert.equal(matrix[0].cells[4].survivesHorizon, true);
  // 8% SWR at 6% return with 6% inflation must exhaust well before 30 years
  assert.equal(matrix[5].cells[0].survivesHorizon, false);
  assert.ok(matrix[5].cells[0].yearsLasted < 15);
});

test('calculateAssetAllocation normalizes weights and computes blended return & vol', () => {
  const res = calculateAssetAllocation(65, 25, 10, 2500000, 10);
  assert.equal(Number(res.blendedReturnPct.toFixed(2)), 10.4);
  assert.equal(Number(res.estimatedVolatilityPct.toFixed(1)), 10.8);
  assert.equal(Math.round(res.rupeeSplit.equity), 1625000);
  assert.equal(Math.round(res.rupeeSplit.debt), 625000);
  assert.equal(Math.round(res.rupeeSplit.gold), 250000);
  assert.equal(Math.round(res.projectedValue / 1000), 6724);
});

test('calculateRebalancing supports both full rebalance and inflow-only mode', () => {
  const full = calculateRebalancing(DEFAULT_REBALANCE_ASSETS, 200000, 5, false);
  assert.equal(full.currentTotal, 2400000);
  assert.equal(full.postInflowTotal, 2600000);
  assert.equal(full.rebalanceTriggered, true);
  assert.equal(full.rows[0].deltaAmount, -90000); // Sell 90k Equity
  assert.equal(full.rows[1].deltaAmount, 300000); // Buy 3L Debt
  assert.equal(full.rows[2].deltaAmount, -10000); // Sell 10k Gold

  const inflow = calculateRebalancing(DEFAULT_REBALANCE_ASSETS, 200000, 5, true);
  assert.ok(inflow.rows.every((r) => r.deltaAmount >= 0));
  assert.equal(inflow.rows[1].deltaAmount, 200000);
});

test('calculateMutualFundTax applies Finance Act 2024 rules accurately', () => {
  const eqLtcg = calculateMutualFundTax(DEFAULT_TAX_INPUTS);
  assert.equal(eqLtcg.gainType, 'LTCG');
  assert.equal(eqLtcg.sectionLabel, 'Section 112A');
  assert.equal(eqLtcg.exemptionApplied, 125000);
  assert.equal(eqLtcg.taxableGain, 195000);
  assert.equal(Math.round(eqLtcg.baseTax), 24375);
  assert.equal(Math.round(eqLtcg.cessAmount), 975);
  assert.equal(Math.round(eqLtcg.totalTax), 25350);
  assert.equal(Math.round(eqLtcg.netPostTaxProceeds), 794650);

  const eqStcg = calculateMutualFundTax({ ...DEFAULT_TAX_INPUTS, holdingMonths: 10 });
  assert.equal(eqStcg.gainType, 'STCG');
  assert.equal(eqStcg.applicableRatePct, 20);

  const debt = calculateMutualFundTax({ ...DEFAULT_TAX_INPUTS, classification: 'debt', holdingMonths: 40 });
  assert.equal(debt.sectionLabel, 'Section 50AA');
  assert.equal(debt.applicableRatePct, 30);

  const hybridLt = calculateMutualFundTax({ ...DEFAULT_TAX_INPUTS, classification: 'hybrid-gold', holdingMonths: 30 });
  assert.equal(hybridLt.gainType, 'LTCG');
  assert.equal(hybridLt.applicableRatePct, 12.5);
  assert.equal(hybridLt.exemptionApplied, 0);

  const loss = calculateMutualFundTax({ ...DEFAULT_TAX_INPUTS, redemptionValue: 400000 });
  assert.equal(loss.gainType, 'LOSS');
  assert.equal(loss.totalTax, 0);
});
