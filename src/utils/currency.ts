const inrExactFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const inrDecimalFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const numberIndianFormatter = new Intl.NumberFormat('en-IN', {
  maximumFractionDigits: 2,
});

export function formatINR(value: number | null | undefined, options?: { decimals?: boolean }): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return 'N/A';
  }
  const formatter = options?.decimals ? inrDecimalFormatter : inrExactFormatter;
  return formatter.format(options?.decimals ? value : Math.round(value));
}

export function formatCompactINR(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return 'N/A';
  }
  const abs = Math.abs(value);
  const sign = value < 0 ? '−' : '';

  if (abs >= 1e7) {
    return `${sign}₹${(abs / 1e7).toFixed(2)} Cr`;
  }
  if (abs >= 1e5) {
    return `${sign}₹${(abs / 1e5).toFixed(2)} L`;
  }
  if (abs >= 1e3) {
    return `${sign}₹${(abs / 1e3).toFixed(1)} K`;
  }
  return `${sign}₹${Math.round(abs)}`;
}

export function formatNav(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return 'N/A';
  }
  return `₹${value.toFixed(4)}`;
}

export function formatPercent(
  value: number | null | undefined,
  options?: { decimals?: number; signed?: boolean }
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return 'N/A';
  }
  const decimals = options?.decimals ?? 2;
  const formatted = Math.abs(value).toFixed(decimals);
  if (value < 0) return `−${formatted}%`;
  if (options?.signed && value > 0) return `+${formatted}%`;
  return `${formatted}%`;
}

export function formatIndianNumber(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return 'N/A';
  }
  return numberIndianFormatter.format(value);
}

/**
 * Pure illustrative SIP future-value calculation (annuity due, nominal monthly rate).
 * Full decimal-safe calculator suite is implemented in Phase 2.
 */
export function calculateQuickSipPreview(
  monthlyAmount: number,
  annualRatePct: number,
  years: number
): { invested: number; estimatedGains: number; futureValue: number } {
  const safeMonthly = Number.isFinite(monthlyAmount) && monthlyAmount > 0 ? monthlyAmount : 0;
  const safeYears = Number.isFinite(years) && years > 0 ? years : 0;
  const months = Math.round(safeYears * 12);
  const invested = safeMonthly * months;

  if (months === 0 || safeMonthly === 0) {
    return { invested: 0, estimatedGains: 0, futureValue: 0 };
  }

  const r = Math.max(0, annualRatePct) / 100 / 12;
  if (r === 0) {
    return { invested, estimatedGains: 0, futureValue: invested };
  }

  const futureValue = safeMonthly * ((Math.pow(1 + r, months) - 1) / r) * (1 + r);
  return {
    invested,
    estimatedGains: futureValue - invested,
    futureValue,
  };
}
