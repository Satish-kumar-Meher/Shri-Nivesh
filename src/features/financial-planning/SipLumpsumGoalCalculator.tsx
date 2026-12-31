import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ChartContainer, FinancialMetricCard, Tabs } from '@/components/ui';
import { CalculatorShell } from './CalculatorShell';
import { SliderInput } from './SliderInput';
import { simulateSipAndLumpsum } from '@/utils/financialCalculators';
import { downloadCsvFile } from '@/utils/researchMath';
import { formatCompactINR, formatINR, formatPercent } from '@/utils/currency';

export type SipGoalMode = 'sip' | 'lumpsum' | 'combined' | 'goal';

interface SipLumpsumGoalCalculatorProps {
  defaultMode?: SipGoalMode;
}

export function SipLumpsumGoalCalculator({ defaultMode = 'sip' }: SipLumpsumGoalCalculatorProps) {
  const [mode, setMode] = useState<SipGoalMode>(defaultMode);
  const [monthlySip, setMonthlySip] = useState(15000);
  const [initialLumpsum, setInitialLumpsum] = useState(defaultMode === 'sip' ? 0 : 200000);
  const [annualReturnPct, setAnnualReturnPct] = useState(12);
  const [years, setYears] = useState(15);
  const [stepUpPct, setStepUpPct] = useState(0);
  const [inflationPct, setInflationPct] = useState(6);
  const [targetCorpus, setTargetCorpus] = useState(10000000);

  const result = useMemo(
    () =>
      simulateSipAndLumpsum({
        monthlySip: mode === 'lumpsum' ? 0 : monthlySip,
        initialLumpsum: mode === 'sip' ? 0 : initialLumpsum,
        annualReturnPct,
        years,
        annualStepUpPct: mode === 'lumpsum' ? 0 : stepUpPct,
        inflationPct,
        targetCorpus: mode === 'goal' ? targetCorpus : undefined,
      }),
    [mode, monthlySip, initialLumpsum, annualReturnPct, years, stepUpPct, inflationPct, targetCorpus]
  );

  const reset = () => {
    setMode(defaultMode);
    setMonthlySip(15000);
    setInitialLumpsum(defaultMode === 'sip' ? 0 : 200000);
    setAnnualReturnPct(12);
    setYears(15);
    setStepUpPct(0);
    setInflationPct(6);
    setTargetCorpus(10000000);
  };

  const pieData = [
    { name: 'Total Invested', value: Math.max(0, result.totalInvested), color: '#d99a55' },
    { name: 'Estimated Gains', value: Math.max(0, result.estimatedGains), color: '#193d35' },
  ];

  const handleDownloadCsv = () => {
    downloadCsvFile(
      'shrinivesh-sip-lumpsum-projection.csv',
      ['Year', 'Annual SIP', 'Total Invested', 'Estimated Gains', 'Future Value', 'Real Value (Inflation Adjusted)'],
      result.yearlySchedule.map((r) => [
        String(r.year),
        r.annualSip.toFixed(0),
        r.totalInvested.toFixed(0),
        r.estimatedGains.toFixed(0),
        r.futureValue.toFixed(0),
        r.realValue.toFixed(0),
      ])
    );
  };

  return (
    <CalculatorShell
      eyebrow="Planning Calculator · Wealth & Goal Projection"
      title="Wealth & Goal Calculator"
      description="Estimate wealth creation from recurring monthly SIPs, one-time lumpsum investments, combined SIP + Lumpsum plans, or solve the monthly SIP needed to reach a target goal."
      onReset={reset}
      onDownloadCsv={handleDownloadCsv}
      pdfFileName="shrinivesh-sip-lumpsum-projection.pdf"
      getPdfSections={() => [
        {
          type: 'summary',
          title: 'User Inputs & Projection Summary',
          items: [
            { label: 'Calculator Mode', value: mode.toUpperCase() },
            { label: 'Monthly SIP', value: mode === 'lumpsum' ? 'N/A' : formatINR(monthlySip) },
            { label: 'Initial Lumpsum', value: mode === 'sip' ? 'N/A' : formatINR(initialLumpsum) },
            { label: 'Expected Return (p.a.)', value: `${annualReturnPct}%` },
            { label: 'Investment Tenure', value: `${years} Years` },
            { label: 'Annual Step-Up / Inflation', value: `${stepUpPct}% / ${inflationPct}%` },
            ...(mode === 'goal' ? [{ label: 'Target Corpus', value: formatINR(targetCorpus) }] : []),
            { label: 'Total Invested', value: formatINR(result.totalInvested) },
            { label: 'Estimated Gains', value: formatINR(result.estimatedGains) },
            { label: 'Projected Future Value', value: formatINR(result.futureValue) },
          ],
        },
        {
          type: 'table',
          title: 'Year-by-Year Projection Schedule',
          headers: ['Year', 'Annual SIP', 'Total Invested', 'Estimated Gains', 'Future Value', 'Real Value'],
          rows: result.yearlySchedule.map((r) => [
            String(r.year),
            formatINR(r.annualSip),
            formatINR(r.totalInvested),
            formatINR(r.estimatedGains),
            formatINR(r.futureValue),
            formatINR(r.realValue),
          ]),
        },
      ]}
      formulas={[
        'Monthly effective rate r_m = (annual return % / 100) / 12 using standard annuity-due monthly compounding.',
        'Each SIP installment is invested at the start of the month: Balance = (Balance + SIP) × (1 + r_m).',
        'Inflation-adjusted real value = Future Value / (1 + inflation%)^years.',
        'Goal Required SIP solves the exact initial monthly SIP (with optional annual step-up) needed to close Target − Lumpsum FV.',
      ]}
      assumptions={[
        'Returns are assumed constant each month for illustration; actual mutual fund NAVs fluctuate daily.',
        'Projections exclude taxes, exit loads, and stamp duty (0.005%).',
        'Annual step-up increases the monthly SIP installment once every 12 months.',
      ]}
    >
      <div className="rounded-xl border border-border-warm bg-surface p-5 space-y-5">
        <Tabs
          variant="segmented"
          ariaLabel="Calculator mode"
          value={mode}
          onChange={setMode}
          options={[
            { value: 'sip', label: 'SIP' },
            { value: 'lumpsum', label: 'Lumpsum' },
            { value: 'combined', label: 'SIP + Lumpsum' },
            { value: 'goal', label: 'Goal' },
          ]}
        />

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {mode !== 'lumpsum' ? (
            <SliderInput
              label="Monthly SIP investment"
              value={monthlySip}
              min={500}
              max={200000}
              step={500}
              unit="currency"
              onChange={setMonthlySip}
            />
          ) : null}

          {mode !== 'sip' ? (
            <SliderInput
              label="Initial lumpsum amount"
              value={initialLumpsum}
              min={0}
              max={10000000}
              step={10000}
              unit="currency"
              onChange={setInitialLumpsum}
            />
          ) : null}

          {mode === 'goal' ? (
            <SliderInput
              label="Target goal corpus"
              value={targetCorpus}
              min={100000}
              max={100000000}
              step={100000}
              unit="currency"
              onChange={setTargetCorpus}
            />
          ) : null}

          <SliderInput
            label="Expected annual return (assumed)"
            value={annualReturnPct}
            min={0}
            max={25}
            step={0.5}
            unit="percent"
            onChange={setAnnualReturnPct}
            helper={`Monthly rate: ${result.monthlyRatePct.toFixed(2)}%`}
          />

          <SliderInput
            label="Investment duration"
            value={years}
            min={1}
            max={40}
            step={1}
            unit="years"
            onChange={setYears}
          />

          {mode !== 'lumpsum' ? (
            <SliderInput
              label="Annual SIP step-up"
              value={stepUpPct}
              min={0}
              max={25}
              step={1}
              unit="percent"
              onChange={setStepUpPct}
            />
          ) : null}

          <SliderInput
            label="Inflation rate (real value check)"
            value={inflationPct}
            min={0}
            max={12}
            step={0.5}
            unit="percent"
            onChange={setInflationPct}
          />
        </div>
      </div>

      {/* Results KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <FinancialMetricCard
          label="Total Invested"
          value={formatINR(result.totalInvested)}
          subtitle={`Over ${years} year(s)`}
        />
        <FinancialMetricCard
          label="Estimated Gains"
          value={formatINR(result.estimatedGains)}
          subtitle={
            result.totalInvested > 0
              ? `${formatPercent((result.estimatedGains / result.totalInvested) * 100, { decimals: 0 })} wealth gain`
              : '—'
          }
          tone={result.estimatedGains >= 0 ? 'positive' : 'negative'}
        />
        <FinancialMetricCard
          label="Projected Future Value"
          value={formatINR(result.futureValue)}
          subtitle={`Real value today: ${formatCompactINR(result.realFutureValue)}`}
        />
        {mode === 'goal' && result.goalSurplusOrShortfall !== null ? (
          <FinancialMetricCard
            label={result.goalSurplusOrShortfall >= 0 ? 'Goal Surplus' : 'Goal Shortfall'}
            value={formatINR(Math.abs(result.goalSurplusOrShortfall))}
            subtitle={
              result.requiredMonthlySip !== null
                ? `Required SIP: ${formatINR(result.requiredMonthlySip)}/mo`
                : '—'
            }
            tone={result.goalSurplusOrShortfall >= 0 ? 'positive' : 'negative'}
          />
        ) : (
          <FinancialMetricCard
            label="Inflation-Adjusted Value"
            value={formatINR(result.realFutureValue)}
            subtitle={`At ${inflationPct}% annual inflation`}
          />
        )}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <ChartContainer
          className="lg:col-span-8"
          title="Growth Curve Over Time"
          subtitle="Invested capital vs nominal projected value vs inflation-adjusted purchasing power"
          heightClass="h-72"
          provenance="Mathematical projection based on user-entered assumed return (not guaranteed)."
        >
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={result.yearlySchedule} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
              <CartesianGrid stroke="#e8e0d4" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="year" tickFormatter={(v: number) => `Yr ${v}`} tick={{ fill: '#77766d', fontSize: 11 }} axisLine={{ stroke: '#e8e0d4' }} tickLine={false} />
              <YAxis tickFormatter={(v: number) => formatCompactINR(v)} tick={{ fill: '#77766d', fontSize: 11 }} axisLine={false} tickLine={false} width={68} />
              <Tooltip
                labelFormatter={(l: unknown) => `Year ${l}`}
                formatter={(v: unknown, name: unknown) => [formatINR(Number(v)), String(name)]}
                contentStyle={{ backgroundColor: '#ffffff', borderColor: '#e8e0d4', borderRadius: '8px', fontSize: '12px' }}
              />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Area type="monotone" dataKey="futureValue" name="Future Value" stroke="#193d35" strokeWidth={2} fill="#193d35" fillOpacity={0.12} isAnimationActive={false} />
              <Area type="monotone" dataKey="realValue" name="Real Value (Today's ₹)" stroke="#4c7a6f" strokeWidth={1.75} strokeDasharray="4 4" fill="none" isAnimationActive={false} />
              <Area type="monotone" dataKey="totalInvested" name="Total Invested" stroke="#d99a55" strokeWidth={2} fill="#d99a55" fillOpacity={0.14} isAnimationActive={false} />
            </AreaChart>
          </ResponsiveContainer>
        </ChartContainer>

        <ChartContainer
          className="lg:col-span-4"
          title="Invested vs Gains"
          subtitle="Composition of maturity value"
          heightClass="h-72"
        >
          <div className="flex h-full flex-col justify-between">
            <div className="h-52 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={48}
                    outerRadius={72}
                    paddingAngle={2}
                    isAnimationActive={false}
                  >
                    {pieData.map((d) => (
                      <Cell key={d.name} fill={d.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v: unknown) => formatINR(Number(v))} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <ul className="space-y-1.5 text-xs">
              {pieData.map((d) => (
                <li key={d.name} className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 text-muted-strong">
                    <span className="h-2.5 w-2.5 rounded-xs" style={{ backgroundColor: d.color }} aria-hidden="true" />
                    {d.name}
                  </span>
                  <span className="font-semibold text-ink tabular-nums">{formatCompactINR(d.value)}</span>
                </li>
              ))}
            </ul>
          </div>
        </ChartContainer>
      </div>

      {/* Year-by-year breakdown */}
      <div className="rounded-xl border border-border-warm bg-surface overflow-hidden">
        <div className="border-b border-border-warm px-5 py-3.5">
          <h2 className="text-sm font-semibold text-ink">Year-by-year projection table</h2>
        </div>
        <div className="max-h-72 overflow-y-auto overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="sticky top-0 border-b border-border-warm bg-cream-subtle font-semibold text-muted-strong">
              <tr>
                <th className="px-5 py-2.5">Year</th>
                <th className="px-3 py-2.5 text-right">Annual SIP</th>
                <th className="px-3 py-2.5 text-right">Total Invested</th>
                <th className="px-3 py-2.5 text-right">Estimated Gains</th>
                <th className="px-3 py-2.5 text-right">Future Value</th>
                <th className="px-5 py-2.5 text-right">Real Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-warm">
              {result.yearlySchedule.map((row) => (
                <tr key={row.year}>
                  <td className="px-5 py-2 font-medium text-ink">Year {row.year}</td>
                  <td className="px-3 py-2 text-right tabular-nums text-muted">{formatINR(row.annualSip)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{formatINR(row.totalInvested)}</td>
                  <td className="px-3 py-2 text-right tabular-nums text-forest">{formatINR(row.estimatedGains)}</td>
                  <td className="px-3 py-2 text-right font-semibold tabular-nums">{formatINR(row.futureValue)}</td>
                  <td className="px-5 py-2 text-right tabular-nums text-muted-strong">{formatINR(row.realValue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </CalculatorShell>
  );
}
