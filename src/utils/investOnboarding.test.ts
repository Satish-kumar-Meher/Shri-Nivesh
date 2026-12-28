import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  INITIAL_INVEST_STATE,
  buildInvestSummaryItems,
  buildInvestWhatsAppMessage,
  buildInvestWhatsAppUrl,
  formatRupeeAmount,
  validateStep1,
  validateStep2,
  type InvestOnboardingState,
} from './investOnboarding';

describe('investOnboarding validation', () => {
  it('requires goal and timeline on step 1', () => {
    const errors = validateStep1(INITIAL_INVEST_STATE);
    assert.ok(errors.goal);
    assert.ok(errors.timeline);
  });

  it('requires custom goal text when "something-else" is selected', () => {
    const errors = validateStep1({
      ...INITIAL_INVEST_STATE,
      goal: 'something-else',
      customGoal: '  ',
      timeline: '5-to-10',
    });
    assert.ok(errors.customGoal);
    assert.equal(errors.timeline, undefined);

    const ok = validateStep1({
      ...INITIAL_INVEST_STATE,
      goal: 'something-else',
      customGoal: 'Sabbatical fund',
      timeline: '5-to-10',
    });
    assert.equal(Object.keys(ok).length, 0);
  });

  it('validates mode, amount, and risk comfort on step 2', () => {
    const emptyErr = validateStep2(INITIAL_INVEST_STATE);
    assert.ok(emptyErr.mode);
    assert.ok(emptyErr.riskComfort);

    const badSip = validateStep2({
      ...INITIAL_INVEST_STATE,
      mode: 'sip',
      sipAmount: '0',
      riskComfort: 'moderate',
    });
    assert.ok(badSip.sipAmount);
    assert.equal(badSip.riskComfort, undefined);

    const badBoth = validateStep2({
      ...INITIAL_INVEST_STATE,
      mode: 'both',
      sipAmount: '15000',
      lumpsumAmount: '-5',
      riskComfort: 'growth',
    });
    assert.equal(badBoth.sipAmount, undefined);
    assert.ok(badBoth.lumpsumAmount);

    const validBoth = validateStep2({
      ...INITIAL_INVEST_STATE,
      mode: 'both',
      sipAmount: '15,000',
      lumpsumAmount: '200000',
      riskComfort: 'growth',
    });
    assert.equal(Object.keys(validBoth).length, 0);
  });
});

describe('investOnboarding WhatsApp & summary helpers', () => {
  const filled: InvestOnboardingState = {
    goal: 'retirement',
    customGoal: '',
    timeline: 'over-15',
    mode: 'both',
    sipAmount: '25000',
    lumpsumAmount: '300000',
    riskComfort: 'growth',
    experience: 'existing-investor',
    investorName: 'Aarav',
    notes: 'Want to review existing ELSS funds too.',
  };

  it('formats INR amounts safely', () => {
    assert.equal(formatRupeeAmount('25000'), '₹25,000');
    assert.equal(formatRupeeAmount('₹1,50,000'), '₹1,50,000');
    assert.equal(formatRupeeAmount('abc'), null);
  });

  it('builds structured summary items mapped back to edit steps', () => {
    const items = buildInvestSummaryItems(filled);
    assert.equal(items.find((i) => i.label === 'Primary goal')?.value, 'Retirement');
    assert.equal(items.find((i) => i.label === 'Primary goal')?.step, 1);
    assert.equal(items.find((i) => i.label === 'Planned amount')?.value, '₹25,000 / month SIP + ₹3,00,000 lumpsum');
    assert.equal(items.find((i) => i.label === 'Planned amount')?.step, 2);
    assert.equal(items.find((i) => i.label === 'Name')?.value, 'Aarav');
  });

  it('builds pre-filled WhatsApp URL using ShriNivesh number +91 9348112495', () => {
    const msg = buildInvestWhatsAppMessage(filled);
    assert.ok(msg.includes('ShriNivesh'));
    assert.ok(msg.includes('Retirement'));
    assert.ok(msg.includes('15+ years'));
    assert.ok(msg.includes('₹25,000 / month SIP + ₹3,00,000 lumpsum'));
    assert.ok(msg.includes('Growth-oriented'));
    assert.ok(msg.includes('Aarav'));

    const url = buildInvestWhatsAppUrl(filled);
    assert.ok(url.startsWith('https://wa.me/919348112495?text='));
    const decoded = decodeURIComponent(url.split('?text=')[1]);
    assert.equal(decoded, msg);
  });
});
