import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateQuickSipPreview,
  formatCompactINR,
  formatINR,
  formatNav,
  formatPercent,
} from './currency';
import { formatDisplayDate, parseNavDate } from './date';

test('formatINR uses Indian rupee grouping without decimals by default', () => {
  assert.equal(formatINR(150000), '₹1,50,000');
  assert.equal(formatINR(12500000), '₹1,25,00,000');
  assert.equal(formatINR(null), 'N/A');
  assert.equal(formatINR(Number.NaN), 'N/A');
});

test('formatINR supports decimals when explicitly requested', () => {
  assert.equal(formatINR(1234.5, { decimals: true }), '₹1,234.50');
});

test('formatCompactINR formats thousands, lakhs, and crores cleanly', () => {
  assert.equal(formatCompactINR(750), '₹750');
  assert.equal(formatCompactINR(25000), '₹25.0 K');
  assert.equal(formatCompactINR(1500000), '₹15.00 L');
  assert.equal(formatCompactINR(24500000), '₹2.45 Cr');
  assert.equal(formatCompactINR(-500000), '−₹5.00 L');
});

test('formatNav and formatPercent format consistently', () => {
  assert.equal(formatNav(96.5525), '₹96.5525');
  assert.equal(formatPercent(12.345, { signed: true }), '+12.35%');
  assert.equal(formatPercent(-4.2, { signed: true }), '−4.20%');
  assert.equal(formatPercent(null), 'N/A');
});

test('parseNavDate handles DD-MM-YYYY, DD-MMM-YYYY, and ISO safely', () => {
  assert.equal(formatDisplayDate(parseNavDate('10-12-2026')), '10 Dec 2026');
  assert.equal(formatDisplayDate(parseNavDate('11-Dec-2026')), '11 Dec 2026');
  assert.equal(formatDisplayDate(parseNavDate('2026-05-28')), '28 May 2026');
  assert.equal(parseNavDate('invalid'), null);
});

test('calculateQuickSipPreview matches annuity-due compounding benchmark', () => {
  const result = calculateQuickSipPreview(15000, 12, 15);
  assert.equal(result.invested, 2700000);
  assert.ok(Math.abs(result.futureValue - 7568640) < 5, `Expected ~7568640, got ${result.futureValue}`);

  const zeroRate = calculateQuickSipPreview(10000, 0, 5);
  assert.equal(zeroRate.invested, 600000);
  assert.equal(zeroRate.futureValue, 600000);
  assert.equal(zeroRate.estimatedGains, 0);
});
