import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertCircle, Plus, Trash2 } from 'lucide-react';
import { Button, ChartContainer, FinancialMetricCard, Input, Select, Tabs } from '@/components/ui';
import { CalculatorShell } from './CalculatorShell';
import { calculateRoiAndCagr } from '@/utils/financialCalculators';
import { downloadCsvFile } from '@/utils/researchMath';
import { formatCompactINR, formatINR, formatPercent } from '@/utils/currency';
import type { CashFlow } from '@/utils/mfReturns';

export type RoiCagrMode = 'standard' | 'xirr';

interface EditableFlowRow {
  id: string;
  date: string;
  kind: 'invest' | 'withdraw';
  amount: number;
}

const DEFAULT_EXTRA_FLOWS: EditableFlowRow[] = [
  { id: 'cf-1', date: '2023-06-15', kind: 'invest', amount: 150000 },
  { id: 'cf-2', date: '2024-09-10', kind: 'invest', amount: 100000 },
  { id: 'cf-3', date: '2025-11-20', kind: 'withdraw', amount: 75000 },
];

interface RoiCagrCalculatorProps {
  defaultMode?: RoiCagrMode;
}

export function RoiCagrCalculator({ defaultMode = 'standard' }: RoiCagrCalculatorProps) {
  const [mode, setMode] = useState<RoiCagrMode>(defaultMode);
  const [initialCost, setInitialCost] = useState(500000);
  const [finalValue, setFinalValue] = useState(defaultMode === 'xirr' ? 1050000 : 885000);
  const [startDate, setStartDate] = useState('2022-04-01');
  const [endDate, setEndDate] = useState('2026-04-01');
  const [extraRows, setExtraRows] = useState<EditableFlowRow[]>(
    defaultMode === 'xirr' ? DEFAULT_EXTRA_FLOWS : []
  );

  const handleModeChange = (next: RoiCagrMode) => {
    setMode(next);
    if (next === 'xirr' && extraRows.length === 0) {
      setExtraRows(DEFAULT_EXTRA_FLOWS);
      setFinalValue(1050000);
    }
  };

  const additionalCashFlows: CashFlow[] = useMemo(() => {
    if (mode !== 'xirr') return [];
    return extraRows
      .filter((row) => row.date && Number.isFinite(row.amount) && row.amount > 0)
      .map((row) => ({
        date: row.date,
        amount: row.kind === 'invest' ? -Math.abs(row.amount) : Math.abs(row.amount),
      }));
  }, [mode, extraRows]);

  const result = useMemo(
    () =>
      calculateRoiAndCagr({
        initialCost,
        finalValue,
        startDateIso: startDate,
        endDateIso: endDate,
        additionalCashFlows,
      }),
    [initialCost, finalValue, startDate, endDate, additionalCashFlows]
  );

  const reset = () => {
    setMode(defaultMode);
    setInitialCost(500000);
    setFinalValue(defaultMode === 'xirr' ? 1050000 : 885000);
    setStartDate('2022-04-01');
    setEndDate('2026-04-01');
    setExtraRows(defaultMode === 'xirr' ? DEFAULT_EXTRA_FLOWS : []);
  };

  const addFlowRow = () => {
    const id = `cf-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    setExtraRows((prev) => [...prev, { id, date: startDate, kind: 'invest', amount: 50000 }]);
  };

  const updateFlowRow = (id: string, patch: Partial<EditableFlowRow>) => {
    setExtraRows((prev) => prev.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  };

  const removeFlowRow = (id: string) => {
    setExtraRows((prev) => prev.filter((row) => row.id !== id));
  };

  // Growth curve for standard point-to-point mode
  const growthChartData = useMemo(() => {
    if (!result.isValidDuration || result.cagrPct === null || initialCost <= 0 || finalValue <= 0) {
      return [];
    }
    const steps = 12;
    const rate = result.cagrPct / 100;
    return Array.from({ length: steps + 1 }, (_, i) => {
      const frac = i / steps;
      const yrs = result.durationYears * frac;
      return {
        label: i === 0 ? 'Start' : i === steps ? 'End' : `${yrs.toFixed(1)}y`,
        value: initialCost * Math.pow(1 + rate, yrs),
        cost: initialCost,
      };
    });
  }, [result.isValidDuration, result.cagrPct, result.durationYears, initialCost, finalValue]);

  // Signed cash-flow bars for XIRR mode
  const cashFlowChartData = useMemo(() => {
    const items: { label: string; date: string; amount: number }[] = [];
    if (initialCost > 0 && startDate) {
      items.push({ label: `${startDate} (Initial)`, date: startDate, amount: -initialCost });
    }
    for (const cf of additionalCashFlows) {
      items.push({
        label: `${cf.date} (${cf.amount < 0 ? 'Invest' : 'Withdraw'})`,
        date: cf.date,
        amount: cf.amount,
      });
    }
    if (endDate) {
      items.push({ label: `${endDate} (Final)`, date: endDate, amount: finalValue });
    }
    return items.sort((a, b) => a.date.localeCompare(b.date));
  }, [initialCost, startDate, additionalCashFlows, endDate, finalValue]);

  const handleDownloadCsv = () => {
    const rows: string[][] = [
      [startDate, 'Initial Investment', (-Math.abs(initialCost)).toFixed(0)],
      ...additionalCashFlows.map((cf) => [
        cf.date,
        cf.amount < 0 ? 'Additional Investment' : 'Withdrawal / Redemption',
        cf.amount.toFixed(0),
      ]),
      [endDate, 'Ending Value', finalValue.toFixed(0)],
    ];
    downloadCsvFile(
      'shrinivesh-cagr-xirr.csv',
      ['Date', 'Cash Flow Type', 'Signed Amount (INR)'],
      rows
    );
  };

  return (
    <CalculatorShell
      eyebrow="Return Analysis · Annualized Returns"
      title="CAGR & XIRR Calculator"
      description="Calculate compound annual growth rate (CAGR) for single lump-sum investments, or switch to XIRR when irregular additional cash flows or withdrawals occur."
      onReset={reset}
      onDownloadCsv={handleDownloadCsv}
      pdfFileName="shrinivesh-cagr-xirr.pdf"
      getPdfSections={() => [
        {
          type: 'summary',
          title: 'User Inputs & Return Summary',
          items: [
            { label: 'Mode', value: mode === 'standard' ? 'CAGR (Lump Sum)' : 'XIRR (Irregular Cash Flows)' },
            { label: 'Initial Investment', value: formatINR(initialCost) },
            { label: 'Ending Value', value: formatINR(finalValue) },
            { label: 'Date Range', value: `${startDate} to ${endDate}` },
            { label: 'CAGR', value: result.cagrPct !== null ? `${result.cagrPct.toFixed(2)}% p.a.` : 'N/A' },
            { label: 'XIRR', value: result.xirrPct !== null ? `${result.xirrPct.toFixed(2)}% p.a.` : 'N/A' },
          ],
        },
        {
          type: 'table',
          title: 'Cash Flow Ledger',
          headers: ['Date', 'Cash Flow Type', 'Signed Amount (INR)'],
          rows: [
            [startDate, 'Initial Investment', formatINR(-Math.abs(initialCost))],
            ...additionalCashFlows.map((cf) => [
              cf.date,
              cf.amount < 0 ? 'Additional Investment' : 'Withdrawal / Redemption',
              formatINR(cf.amount),
            ]),
            [endDate, 'Ending Value', formatINR(finalValue)],
          ],
        },
      ]}
      formulas={[
        'CAGR % = ((Ending Value / Initial Cost)^(365.25 / Days) − 1) × 100 — strictly for single start/end cash flows.',
        'XIRR solves Σ CF_i / (1 + r)^((d_i − d_0) / 365) = 0 across dated investments (negative) and withdrawals/final value (positive).',
      ]}
      assumptions={[
        'CAGR is intentionally withheld whenever irregular intermediate cash flows exist because time-weighted point-to-point compounding ignores interim timing.',
        'Pre-tax nominal figures; brokerage, exit load, STT, and capital gains taxes are excluded.',
        'Date differences use exact calendar days between entered ISO dates.',
      ]}
    >
      {/* Inputs */}
      <div className="rounded-xl border border-border-warm bg-surface p-5 space-y-5">
        <Tabs
          variant="segmented"
          ariaLabel="Return calculation mode"
          value={mode}
          onChange={handleModeChange}
          options={[
            { value: 'standard', label: 'CAGR (Lump Sum)' },
            { value: 'xirr', label: 'XIRR (Irregular Cash Flows)' },
          ]}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Input
            label="Initial investment (₹)"
            type="number"
            min={0}
            step={1000}
            value={Number.isFinite(initialCost) ? initialCost : ''}
            onChange={(e) => setInitialCost(Math.max(0, Number.parseFloat(e.target.value) || 0))}
          />
          <Input
            label="Final / current value (₹)"
            type="number"
            min={0}
            step={1000}
            value={Number.isFinite(finalValue) ? finalValue : ''}
            onChange={(e) => setFinalValue(Math.max(0, Number.parseFloat(e.target.value) || 0))}
          />
          <Input
            label="Start date"
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
          <Input
            label="End date"
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
          />
        </div>

        {mode === 'xirr' ? (
          <div className="space-y-3 border-t border-border-warm pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-xs font-semibold text-ink">Additional dated cash flows</h2>
                <p className="text-[11px] text-muted">
                  Top-ups are recorded as outflows (−) and partial redemptions or dividends as inflows (+).
                </p>
              </div>
              <Button variant="secondary" size="sm" onClick={addFlowRow}>
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add cash flow</span>
              </Button>
            </div>

            {extraRows.length === 0 ? (
              <p className="rounded-lg border border-dashed border-border-warm bg-cream-subtle px-4 py-3 text-xs text-muted">
                No intermediate cash flows added — add a row above to compute irregular cash-flow XIRR.
              </p>
            ) : (
              <div className="space-y-2">
                {extraRows.map((row) => (
                  <div
                    key={row.id}
                    className="grid grid-cols-1 gap-2 rounded-lg border border-border-warm bg-cream-subtle/50 p-3 sm:grid-cols-12 sm:items-end"
                  >
                    <div className="sm:col-span-4">
                      <Input
                        label="Date"
                        type="date"
                        value={row.date}
                        onChange={(e) => updateFlowRow(row.id, { date: e.target.value })}
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <Select
                        label="Type"
                        value={row.kind}
                        onChange={(e) =>
                          updateFlowRow(row.id, {
                            kind: e.target.value === 'withdraw' ? 'withdraw' : 'invest',
                          })
                        }
                        options={[
                          { value: 'invest', label: 'Investment (−)' },
                          { value: 'withdraw', label: 'Withdrawal (+)' },
                        ]}
                      />
                    </div>
                    <div className="sm:col-span-4">
                      <Input
                        label="Amount (₹)"
                        type="number"
                        min={0}
                        step={1000}
                        value={Number.isFinite(row.amount) ? row.amount : ''}
                        onChange={(e) =>
                          updateFlowRow(row.id, {
                            amount: Math.max(0, Number.parseFloat(e.target.value) || 0),
                          })
                        }
                      />
                    </div>
                    <div className="sm:col-span-1 flex justify-end">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-10 w-10 px-0"
                        aria-label="Remove cash flow row"
                        onClick={() => removeFlowRow(row.id)}
                      >
                        <Trash2 className="h-4 w-4 text-muted hover:text-negative" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : null}

        {!result.isValidDuration && result.validationMessage ? (
          <div className="flex items-center gap-2 rounded-lg border border-negative/30 bg-negative/5 px-3 py-2 text-xs text-negative">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{result.validationMessage}</span>
          </div>
        ) : null}
      </div>

      {result.useXirrRecommended && result.isValidDuration ? (
        <div
          role="note"
          className="flex items-start gap-2.5 rounded-xl border border-gold/50 bg-cream-subtle px-4 py-3 text-xs leading-relaxed text-muted-strong"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-gold-deep" aria-hidden="true" />
          <p>
            <strong className="text-ink">CAGR withheld for accuracy:</strong> Intermediate cash flows were detected, so simple CAGR is misleading. Use the <strong className="text-ink">XIRR</strong> metric below for exact money-weighted annualized returns.
          </p>
        </div>
      ) : null}

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <FinancialMetricCard
          label="Net Profit / Loss"
          value={formatINR(result.profitLoss)}
          subtitle={`Invested: ${formatCompactINR(result.totalInvested)}`}
          tone={result.profitLoss >= 0 ? 'positive' : 'negative'}
        />
        <FinancialMetricCard
          label="Wealth Multiple"
          value={
            result.totalInvested > 0
              ? `${((result.totalInvested + result.profitLoss) / result.totalInvested).toFixed(2)}×`
              : '—'
          }
          subtitle={
            result.isValidDuration
              ? `${result.durationDays} days (${result.durationYears.toFixed(2)} yrs)`
              : 'Invalid dates'
          }
        />
        <FinancialMetricCard
          label="CAGR (Annualized)"
          value={
            result.useXirrRecommended
              ? 'Use XIRR'
              : result.cagrPct !== null
                ? formatPercent(result.cagrPct, { signed: true })
                : '—'
          }
          subtitle={
            result.useXirrRecommended
              ? 'Withheld due to extra cash flows'
              : 'Single lump-sum compounding'
          }
          tone={
            !result.useXirrRecommended && result.cagrPct !== null
              ? result.cagrPct >= 0
                ? 'positive'
                : 'negative'
              : 'default'
          }
        />
        <FinancialMetricCard
          label="XIRR (Money-Weighted)"
          value={result.xirrPct !== null ? formatPercent(result.xirrPct, { signed: true }) : '—'}
          subtitle="Accounts for exact cash-flow dates"
          tone={result.xirrPct !== null ? (result.xirrPct >= 0 ? 'positive' : 'negative') : 'default'}
        />
      </div>

      {/* Chart */}
      {mode === 'standard' && !result.useXirrRecommended ? (
        <ChartContainer
          title="Implied Compounded Growth Path"
          subtitle="Smooth annualised curve implied by the calculated CAGR between start and end values"
          heightClass="h-72"
          provenance="Mathematical CAGR curve from entered start/end dates and values."
        >
          {growthChartData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={growthChartData} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
                <CartesianGrid stroke="#e8e0d4" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: '#77766d', fontSize: 11 }} axisLine={{ stroke: '#e8e0d4' }} tickLine={false} />
                <YAxis
                  tickFormatter={(v: number) => formatCompactINR(v)}
                  tick={{ fill: '#77766d', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={68}
                />
                <Tooltip
                  formatter={(v: unknown, name: unknown) => [formatINR(Number(v)), String(name)]}
                  contentStyle={{ backgroundColor: '#ffffff', borderColor: '#e8e0d4', borderRadius: '8px', fontSize: '12px' }}
                />
                <Area type="monotone" dataKey="value" name="Compounded Value" stroke="#193d35" strokeWidth={2} fill="#193d35" fillOpacity={0.14} isAnimationActive={false} />
                <Area type="monotone" dataKey="cost" name="Initial Cost" stroke="#d99a55" strokeWidth={1.75} strokeDasharray="4 4" fill="none" isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex h-full items-center justify-center text-xs text-muted">
              Enter valid positive values and an end date after the start date to view the curve.
            </div>
          )}
        </ChartContainer>
      ) : (
        <ChartContainer
          title="Signed Cash-Flow Timeline"
          subtitle="Outflows invested shown below zero; withdrawals and ending value shown above zero"
          heightClass="h-72"
          provenance="XIRR solved using exact calendar-day intervals across all dated cash flows."
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={cashFlowChartData} margin={{ top: 8, right: 12, left: 0, bottom: 20 }}>
              <CartesianGrid stroke="#e8e0d4" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="date"
                tick={{ fill: '#77766d', fontSize: 10 }}
                axisLine={{ stroke: '#e8e0d4' }}
                tickLine={false}
              />
              <YAxis
                tickFormatter={(v: number) => formatCompactINR(v)}
                tick={{ fill: '#77766d', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={68}
              />
              <ReferenceLine y={0} stroke="#26352e" strokeOpacity={0.4} />
              <Tooltip
                formatter={(v: unknown) => [formatINR(Number(v)), 'Cash Flow']}
                labelFormatter={(l: unknown) => `Date: ${String(l)}`}
                contentStyle={{ backgroundColor: '#ffffff', borderColor: '#e8e0d4', borderRadius: '8px', fontSize: '12px' }}
              />
              <Bar dataKey="amount" radius={[4, 4, 0, 0]} isAnimationActive={false}>
                {cashFlowChartData.map((row, idx) => (
                  <Cell key={`${row.label}-${idx}`} fill={row.amount >= 0 ? '#193d35' : '#d99a55'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartContainer>
      )}

      {/* Cash flow ledger */}
      <div className="rounded-xl border border-border-warm bg-surface overflow-hidden">
        <div className="border-b border-border-warm px-5 py-3.5">
          <h2 className="text-sm font-semibold text-ink">Cash-flow ledger used in calculation</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="border-b border-border-warm bg-cream-subtle font-semibold text-muted-strong">
              <tr>
                <th className="px-5 py-2.5">Date</th>
                <th className="px-3 py-2.5">Cash Flow Type</th>
                <th className="px-5 py-2.5 text-right">Signed Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-warm">
              {cashFlowChartData.map((row, idx) => (
                <tr key={`${row.label}-${idx}`}>
                  <td className="px-5 py-2 font-medium text-ink tabular-nums">{row.date}</td>
                  <td className="px-3 py-2 text-muted-strong">{row.label.replace(`${row.date} `, '')}</td>
                  <td
                    className={`px-5 py-2 text-right font-semibold tabular-nums ${
                      row.amount >= 0 ? 'text-forest' : 'text-gold-deep'
                    }`}
                  >
                    {row.amount >= 0 ? `+ ${formatINR(row.amount)}` : `− ${formatINR(Math.abs(row.amount))}`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </CalculatorShell>
  );
}
