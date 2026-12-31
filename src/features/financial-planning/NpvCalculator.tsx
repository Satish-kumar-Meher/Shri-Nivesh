import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Plus, Trash2 } from 'lucide-react';
import { Button, ChartContainer, FinancialMetricCard, Input, Select } from '@/components/ui';
import { CalculatorShell } from './CalculatorShell';
import { SliderInput } from './SliderInput';
import { calculateNpvAnalysis } from '@/utils/financialCalculators';
import { downloadCsvFile } from '@/utils/researchMath';
import { formatCompactINR, formatINR } from '@/utils/currency';

const DEFAULT_CASH_FLOWS = [150000, 180000, 200000, 190000, 220000];

export function NpvCalculator() {
  const [initialInvestment, setInitialInvestment] = useState(500000);
  const [discountRatePct, setDiscountRatePct] = useState(12);
  const [frequency, setFrequency] = useState<'annual' | 'monthly'>('annual');
  const [cashFlows, setCashFlows] = useState<number[]>(DEFAULT_CASH_FLOWS);

  const result = useMemo(
    () =>
      calculateNpvAnalysis({
        initialInvestment,
        discountRatePct,
        frequency,
        futureCashFlows: cashFlows,
      }),
    [initialInvestment, discountRatePct, frequency, cashFlows]
  );

  const reset = () => {
    setInitialInvestment(500000);
    setDiscountRatePct(12);
    setFrequency('annual');
    setCashFlows(DEFAULT_CASH_FLOWS);
  };

  const updateCashFlow = (index: number, raw: string) => {
    const parsed = Number.parseFloat(raw);
    setCashFlows((prev) =>
      prev.map((val, idx) => (idx === index ? (Number.isFinite(parsed) ? parsed : 0) : val))
    );
  };

  const addPeriod = () => {
    setCashFlows((prev) => [...prev, prev.length > 0 ? prev[prev.length - 1] : 100000]);
  };

  const removePeriod = (index: number) => {
    setCashFlows((prev) => prev.filter((_, idx) => idx !== index));
  };

  const periodUnit = frequency === 'monthly' ? 'Mo' : 'Yr';

  const cumulativeChartData = useMemo(
    () => [
      { period: '0', label: `${periodUnit} 0`, cumulativePv: -initialInvestment },
      ...result.rows.map((r) => ({
        period: String(r.period),
        label: `${periodUnit} ${r.period}`,
        cumulativePv: r.cumulativePv,
      })),
    ],
    [initialInvestment, periodUnit, result.rows]
  );

  const handleDownloadCsv = () => {
    downloadCsvFile(
      'shrinivesh-npv-analysis.csv',
      ['Period', 'Nominal Cash Flow', 'Discount Factor', 'Present Value', 'Cumulative PV'],
      [
        ['0', (-initialInvestment).toFixed(0), '1.0000', (-initialInvestment).toFixed(0), (-initialInvestment).toFixed(0)],
        ...result.rows.map((r) => [
          String(r.period),
          r.cashFlow.toFixed(0),
          r.discountFactor.toFixed(4),
          r.presentValue.toFixed(0),
          r.cumulativePv.toFixed(0),
        ]),
      ]
    );
  };

  return (
    <CalculatorShell
      eyebrow="Return Analysis · Discounted Cash Flow"
      title="NPV (Net Present Value) Calculator"
      description="Discount expected future cash flows (positive inflows or negative follow-on outlays) back to today using your required cost of capital or hurdle rate."
      onReset={reset}
      onDownloadCsv={handleDownloadCsv}
      pdfFileName="shrinivesh-npv-analysis.pdf"
      getPdfSections={() => [
        {
          type: 'summary',
          title: 'Discounted Cash Flow Summary',
          items: [
            { label: 'Initial Investment', value: formatINR(initialInvestment) },
            { label: 'Discount Rate (p.a.)', value: `${discountRatePct}% (${frequency})` },
            { label: 'Net Present Value (NPV)', value: formatINR(result.npv) },
            { label: 'Profitability Index', value: result.profitabilityIndex !== null ? result.profitabilityIndex.toFixed(2) : 'N/A' },
          ],
        },
        {
          type: 'table',
          title: 'Cash Flow Schedule',
          headers: ['Period', 'Nominal Cash Flow', 'Discount Factor', 'Present Value', 'Cumulative PV'],
          rows: [
            ['0', formatINR(-initialInvestment), '1.0000', formatINR(-initialInvestment), formatINR(-initialInvestment)],
            ...result.rows.map((r) => [
              String(r.period),
              formatINR(r.cashFlow),
              r.discountFactor.toFixed(4),
              formatINR(r.presentValue),
              formatINR(r.cumulativePv),
            ]),
          ],
        },
      ]}
      formulas={[
        'NPV = −Initial Outlay + Σ [ CF_t / (1 + r)^t ], where t runs from period 1 to N.',
        'For monthly frequency, periodic discount rate r = (annual discount rate % / 100) / 12.',
        'Profitability Index (PI) = Total Present Value of Future Cash Flows / Initial Investment.',
      ]}
      assumptions={[
        'Cash flows occur at the end of each equal period (annual or monthly).',
        'Positive NPV indicates projected returns exceed your entered discount rate; negative NPV means they fall short.',
        'Outputs are deterministic and exclude taxes, inflation variability, and project execution risk.',
      ]}
    >
      {/* Inputs */}
      <div className="rounded-xl border border-border-warm bg-surface p-5 space-y-5">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          <SliderInput
            label="Initial investment (Period 0)"
            value={initialInvestment}
            min={0}
            max={50000000}
            step={25000}
            unit="currency"
            onChange={setInitialInvestment}
          />
          <SliderInput
            label="Annual discount rate / hurdle rate"
            value={discountRatePct}
            min={0}
            max={35}
            step={0.5}
            unit="percent"
            onChange={setDiscountRatePct}
            helper={`Periodic rate: ${result.periodicDiscountRatePct.toFixed(2)}% per ${frequency === 'monthly' ? 'month' : 'year'}`}
          />
          <Select
            label="Cash-flow frequency"
            value={frequency}
            onChange={(e) => setFrequency(e.target.value === 'monthly' ? 'monthly' : 'annual')}
            options={[
              { value: 'annual', label: 'Annual periods' },
              { value: 'monthly', label: 'Monthly periods' },
            ]}
          />
        </div>

        <div className="space-y-3 border-t border-border-warm pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xs font-semibold text-ink">Future cash flows (negative values supported)</h2>
              <p className="text-[11px] text-muted">
                Enter expected net cash inflow (+) or follow-on outlay (−) for each period.
              </p>
            </div>
            <Button variant="secondary" size="sm" onClick={addPeriod}>
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add {frequency === 'monthly' ? 'month' : 'year'}</span>
            </Button>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {cashFlows.map((val, idx) => (
              <div
                key={`npv-cf-${idx}`}
                className="flex items-end gap-2 rounded-lg border border-border-warm bg-cream-subtle/50 p-2.5"
              >
                <div className="flex-1 min-w-0">
                  <Input
                    label={`${frequency === 'monthly' ? 'Month' : 'Year'} ${idx + 1} (₹)`}
                    type="number"
                    step={5000}
                    value={Number.isFinite(val) ? val : ''}
                    onChange={(e) => updateCashFlow(idx, e.target.value)}
                  />
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-10 w-10 px-0 shrink-0"
                  disabled={cashFlows.length <= 1}
                  aria-label={`Remove ${periodUnit} ${idx + 1}`}
                  onClick={() => removePeriod(idx)}
                >
                  <Trash2 className="h-4 w-4 text-muted" aria-hidden="true" />
                </Button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <FinancialMetricCard
          label="Net Present Value (NPV)"
          value={formatINR(result.npv)}
          subtitle={result.decision}
          tone={
            result.decision === 'Positive NPV'
              ? 'positive'
              : result.decision === 'Negative NPV'
                ? 'negative'
                : 'default'
          }
        />
        <FinancialMetricCard
          label="Total Future Cash Flows"
          value={formatINR(result.totalCashInflows)}
          subtitle={`Undiscounted across ${cashFlows.length} periods`}
        />
        <FinancialMetricCard
          label="PV of Future Cash Flows"
          value={formatINR(result.totalPresentValueOfInflows)}
          subtitle={`Discounted at ${discountRatePct}% p.a.`}
        />
        <FinancialMetricCard
          label="Profitability Index (PI)"
          value={result.profitabilityIndex !== null ? `${result.profitabilityIndex.toFixed(2)}×` : '—'}
          subtitle={
            result.profitabilityIndex !== null
              ? result.profitabilityIndex >= 1
                ? 'Above 1.0× value threshold'
                : 'Below 1.0× value threshold'
              : 'Requires positive outlay'
          }
          tone={
            result.profitabilityIndex !== null
              ? result.profitabilityIndex >= 1
                ? 'positive'
                : 'negative'
              : 'default'
          }
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <ChartContainer
          className="lg:col-span-6"
          title="Nominal Cash Flow vs Present Value"
          subtitle="Time value of money effect across each period"
          heightClass="h-72"
          provenance={`Discounted at ${discountRatePct}% annual rate (${frequency}).`}
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={result.rows} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
              <CartesianGrid stroke="#e8e0d4" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="period"
                tickFormatter={(v: number) => `${periodUnit} ${v}`}
                tick={{ fill: '#77766d', fontSize: 11 }}
                axisLine={{ stroke: '#e8e0d4' }}
                tickLine={false}
              />
              <YAxis
                tickFormatter={(v: number) => formatCompactINR(v)}
                tick={{ fill: '#77766d', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={66}
              />
              <ReferenceLine y={0} stroke="#26352e" strokeOpacity={0.35} />
              <Tooltip
                labelFormatter={(l: unknown) => `${frequency === 'monthly' ? 'Month' : 'Year'} ${String(l)}`}
                formatter={(v: unknown, name: unknown) => [formatINR(Number(v)), String(name)]}
                contentStyle={{ backgroundColor: '#ffffff', borderColor: '#e8e0d4', borderRadius: '8px', fontSize: '12px' }}
              />
              <Legend wrapperStyle={{ fontSize: '11px' }} />
              <Bar dataKey="cashFlow" name="Nominal Cash Flow" fill="#d99a55" radius={[4, 4, 0, 0]} isAnimationActive={false} />
              <Bar dataKey="presentValue" name="Present Value" fill="#193d35" radius={[4, 4, 0, 0]} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </ChartContainer>

        <ChartContainer
          className="lg:col-span-6"
          title="Cumulative Present Value"
          subtitle="Tracks discounted payback toward and past the ₹0 break-even line"
          heightClass="h-72"
          provenance="Starts at negative Period 0 outlay."
        >
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={cumulativeChartData} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
              <CartesianGrid stroke="#e8e0d4" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fill: '#77766d', fontSize: 11 }}
                axisLine={{ stroke: '#e8e0d4' }}
                tickLine={false}
              />
              <YAxis
                tickFormatter={(v: number) => formatCompactINR(v)}
                tick={{ fill: '#77766d', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={66}
              />
              <ReferenceLine y={0} stroke="#d99a55" strokeDasharray="4 4" />
              <Tooltip
                formatter={(v: unknown) => [formatINR(Number(v)), 'Cumulative PV']}
                contentStyle={{ backgroundColor: '#ffffff', borderColor: '#e8e0d4', borderRadius: '8px', fontSize: '12px' }}
              />
              <Line
                type="monotone"
                dataKey="cumulativePv"
                name="Cumulative PV"
                stroke="#193d35"
                strokeWidth={2.25}
                dot={{ r: 3.5, fill: '#193d35' }}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </ChartContainer>
      </div>

      {/* Period schedule */}
      <div className="rounded-xl border border-border-warm bg-surface overflow-hidden">
        <div className="border-b border-border-warm px-5 py-3.5">
          <h2 className="text-sm font-semibold text-ink">Period-by-period discounting schedule</h2>
        </div>
        <div className="max-h-72 overflow-y-auto overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="sticky top-0 border-b border-border-warm bg-cream-subtle font-semibold text-muted-strong">
              <tr>
                <th className="px-5 py-2.5">Period</th>
                <th className="px-3 py-2.5 text-right">Cash Flow</th>
                <th className="px-3 py-2.5 text-right">Discount Factor</th>
                <th className="px-3 py-2.5 text-right">Present Value</th>
                <th className="px-5 py-2.5 text-right">Cumulative PV</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-warm">
              <tr>
                <td className="px-5 py-2 font-medium text-ink">{periodUnit} 0 (Outlay)</td>
                <td className="px-3 py-2 text-right tabular-nums text-negative">− {formatINR(initialInvestment)}</td>
                <td className="px-3 py-2 text-right tabular-nums text-muted">1.0000</td>
                <td className="px-3 py-2 text-right tabular-nums text-negative">− {formatINR(initialInvestment)}</td>
                <td className="px-5 py-2 text-right font-semibold tabular-nums text-negative">
                  − {formatINR(initialInvestment)}
                </td>
              </tr>
              {result.rows.map((row) => (
                <tr key={row.period}>
                  <td className="px-5 py-2 font-medium text-ink">{periodUnit} {row.period}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{formatINR(row.cashFlow)}</td>
                  <td className="px-3 py-2 text-right tabular-nums text-muted">{row.discountFactor.toFixed(4)}</td>
                  <td className="px-3 py-2 text-right tabular-nums text-forest">{formatINR(row.presentValue)}</td>
                  <td
                    className={`px-5 py-2 text-right font-semibold tabular-nums ${
                      row.cumulativePv >= 0 ? 'text-forest' : 'text-gold-deep'
                    }`}
                  >
                    {formatINR(row.cumulativePv)}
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
