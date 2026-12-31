import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertCircle } from 'lucide-react';
import { ChartContainer, FinancialMetricCard } from '@/components/ui';
import { CalculatorShell } from './CalculatorShell';
import { SliderInput } from './SliderInput';
import { calculateSwpPlan } from '@/utils/financialCalculators';
import { downloadCsvFile } from '@/utils/researchMath';
import { formatCompactINR, formatINR } from '@/utils/currency';

export function SwpCalculator() {
  const [initialCorpus, setInitialCorpus] = useState(5000000);
  const [monthlyWithdrawal, setMonthlyWithdrawal] = useState(35000);
  const [annualReturnPct, setAnnualReturnPct] = useState(8);
  const [years, setYears] = useState(20);
  const [annualIncreasePct, setAnnualIncreasePct] = useState(0);

  const result = useMemo(
    () =>
      calculateSwpPlan({
        initialCorpus,
        monthlyWithdrawal,
        annualReturnPct,
        years,
        annualIncreasePct,
      }),
    [initialCorpus, monthlyWithdrawal, annualReturnPct, years, annualIncreasePct]
  );

  const reset = () => {
    setInitialCorpus(5000000);
    setMonthlyWithdrawal(35000);
    setAnnualReturnPct(8);
    setYears(20);
    setAnnualIncreasePct(0);
  };

  const handleCsv = () => {
    downloadCsvFile(
      'shrinivesh-swp-projection.csv',
      ['Year', 'Annual Withdrawn', 'Cumulative Withdrawn', 'Interest Earned', 'Ending Balance'],
      result.yearlySchedule.map((r) => [
        String(r.year),
        r.annualWithdrawn.toFixed(0),
        r.totalWithdrawn.toFixed(0),
        r.interestEarned.toFixed(0),
        r.endingBalance.toFixed(0),
      ])
    );
  };

  const initialSwrPct = initialCorpus > 0 ? ((monthlyWithdrawal * 12) / initialCorpus) * 100 : 0;

  return (
    <CalculatorShell
      eyebrow="Planning Calculator · Systematic Withdrawals"
      title="SWP Calculator"
      description="Estimate how long your corpus lasts under regular monthly withdrawals with optional annual inflation step-up and a strict non-negative balance floor."
      onReset={reset}
      onDownloadCsv={handleCsv}
      pdfFileName="shrinivesh-swp-projection.pdf"
      getPdfSections={() => [
        {
          type: 'summary',
          title: 'SWP Projection Summary',
          items: [
            { label: 'Initial Corpus', value: formatINR(initialCorpus) },
            { label: 'Monthly Withdrawal', value: formatINR(monthlyWithdrawal) },
            { label: 'Expected Return / Horizon', value: `${annualReturnPct}% p.a. / ${years} yrs` },
            { label: 'Initial Withdrawal Rate', value: `${initialSwrPct.toFixed(2)}% p.a.` },
            { label: 'Total Withdrawn', value: formatINR(result.totalWithdrawn) },
            { label: 'Ending Balance', value: formatINR(result.endingBalance) },
          ],
        },
        {
          type: 'table',
          title: 'Yearly Withdrawal Schedule',
          headers: ['Year', 'Annual Withdrawn', 'Cumulative Withdrawn', 'Interest Earned', 'Ending Balance'],
          rows: result.yearlySchedule.map((r) => [
            String(r.year),
            formatINR(r.annualWithdrawn),
            formatINR(r.totalWithdrawn),
            formatINR(r.interestEarned),
            formatINR(r.endingBalance),
          ]),
        },
      ]}
      formulas={[
        'Monthly compounding uses nominal rate r_m = (expected annual return % / 100) / 12 before each end-of-month payout.',
        'Balance_t = max(0, Balance_{t-1} × (1 + r_m) − Withdrawal_t).',
        'Optional annual withdrawal increase escalates the monthly payout once every 12 months.',
      ]}
      assumptions={[
        'Assumes a constant monthly return for illustration; real mutual fund NAVs fluctuate and early drawdowns shorten longevity.',
        'Capital gains taxes and exit loads on redemptions are excluded.',
      ]}
    >
      <div className="rounded-xl border border-border-warm bg-surface p-5 space-y-5">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          <SliderInput
            label="Initial investment corpus"
            value={initialCorpus}
            min={100000}
            max={100000000}
            step={100000}
            unit="currency"
            onChange={setInitialCorpus}
          />
          <SliderInput
            label="Monthly withdrawal"
            value={monthlyWithdrawal}
            min={1000}
            max={500000}
            step={1000}
            unit="currency"
            onChange={setMonthlyWithdrawal}
            helper={`Initial annual withdrawal rate: ${initialSwrPct.toFixed(1)}%`}
          />
          <SliderInput
            label="Expected annual return"
            value={annualReturnPct}
            min={0}
            max={20}
            step={0.5}
            unit="percent"
            onChange={setAnnualReturnPct}
          />
          <SliderInput
            label="Withdrawal duration"
            value={years}
            min={1}
            max={40}
            step={1}
            unit="years"
            onChange={setYears}
          />
          <SliderInput
            label="Annual withdrawal increase"
            value={annualIncreasePct}
            min={0}
            max={15}
            step={0.5}
            unit="percent"
            onChange={setAnnualIncreasePct}
            helper="Optional inflation adjustment"
          />
        </div>
      </div>

      {result.exhausted ? (
        <div
          role="note"
          className="flex items-start gap-2.5 rounded-xl border border-negative/30 bg-negative/5 px-4 py-3 text-xs text-negative"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>
            <strong>Corpus depleted in Year {result.exhaustionYear}</strong> ({result.monthsLasted} of{' '}
            {result.targetMonths} planned months funded). Lower the monthly withdrawal or increase the corpus/horizon assumptions.
          </p>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <FinancialMetricCard
          label="Initial Corpus"
          value={formatINR(initialCorpus)}
          subtitle={`${initialSwrPct.toFixed(1)}% starting SWR`}
        />
        <FinancialMetricCard
          label="Total Withdrawn"
          value={formatINR(result.totalWithdrawn)}
          subtitle={`Over ${Math.ceil(result.monthsLasted / 12)} year(s)`}
        />
        <FinancialMetricCard
          label="Interest / Gains Earned"
          value={formatINR(result.totalInterestEarned)}
          subtitle={`At ${annualReturnPct}% p.a. assumed`}
          tone="positive"
        />
        <FinancialMetricCard
          label="Final Balance"
          value={formatINR(result.endingBalance)}
          subtitle={
            result.exhausted
              ? `Exhausted after ${result.monthsLasted} mo`
              : `Sustained full ${years} yrs`
          }
          tone={result.exhausted ? 'negative' : 'positive'}
        />
      </div>

      <ChartContainer
        title="Remaining Corpus vs Cumulative Withdrawals"
        subtitle="Annual end-of-year balance alongside total payouts drawn"
        heightClass="h-72"
        provenance="Deterministic projection using constant assumed return (not guaranteed)."
      >
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={result.yearlySchedule} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
            <CartesianGrid stroke="#e8e0d4" strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="year"
              tickFormatter={(v: number) => `Yr ${v}`}
              tick={{ fill: '#77766d', fontSize: 11 }}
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
            <Tooltip
              labelFormatter={(l: unknown) => `Year ${l}`}
              formatter={(v: unknown, name: unknown) => [formatINR(Number(v)), String(name)]}
              contentStyle={{
                backgroundColor: '#ffffff',
                borderColor: '#e8e0d4',
                borderRadius: '8px',
                fontSize: '12px',
              }}
            />
            <Legend wrapperStyle={{ fontSize: '12px' }} />
            <Area
              type="monotone"
              dataKey="endingBalance"
              name="Remaining Balance"
              stroke="#193d35"
              strokeWidth={2}
              fill="#193d35"
              fillOpacity={0.14}
              isAnimationActive={false}
            />
            <Area
              type="monotone"
              dataKey="totalWithdrawn"
              name="Cumulative Withdrawn"
              stroke="#d99a55"
              strokeWidth={2}
              fill="#d99a55"
              fillOpacity={0.12}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </ChartContainer>

      <div className="rounded-xl border border-border-warm bg-surface overflow-hidden">
        <div className="border-b border-border-warm px-5 py-3.5">
          <h2 className="text-sm font-semibold text-ink">Year-by-year withdrawal schedule</h2>
        </div>
        <div className="max-h-72 overflow-y-auto overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="sticky top-0 border-b border-border-warm bg-cream-subtle font-semibold text-muted-strong">
              <tr>
                <th className="px-5 py-2.5">Year</th>
                <th className="px-3 py-2.5 text-right">Annual Withdrawn</th>
                <th className="px-3 py-2.5 text-right">Total Withdrawn</th>
                <th className="px-3 py-2.5 text-right">Interest Earned</th>
                <th className="px-5 py-2.5 text-right">Ending Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-warm">
              {result.yearlySchedule.map((row) => (
                <tr key={row.year}>
                  <td className="px-5 py-2 font-medium text-ink">Year {row.year}</td>
                  <td className="px-3 py-2 text-right tabular-nums text-muted-strong">
                    {formatINR(row.annualWithdrawn)}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {formatINR(row.totalWithdrawn)}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums text-forest">
                    {formatINR(row.interestEarned)}
                  </td>
                  <td
                    className={`px-5 py-2 text-right font-semibold tabular-nums ${
                      row.endingBalance <= 0.01 ? 'text-negative' : 'text-ink'
                    }`}
                  >
                    {formatINR(row.endingBalance)}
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
