import { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CalculatorShell } from './CalculatorShell';
import { SliderInput } from './SliderInput';
import { formatCompactINR, formatINR } from '@/utils/currency';
import {
  DEFAULT_STRESS_INPUTS,
  downloadPlanningCsv,
  runRetirementStressTest,
  type RetirementStressInputs,
} from '@/utils/planningSuite';
import { cn } from '@/utils/cn';

export function RetirementStressTestTool() {
  const [inputs, setInputs] = useState<RetirementStressInputs>(DEFAULT_STRESS_INPUTS);

  const result = useMemo(() => runRetirementStressTest(inputs), [inputs]);

  const update = <K extends keyof RetirementStressInputs>(
    key: K,
    val: RetirementStressInputs[K]
  ) => {
    setInputs((prev) => ({ ...prev, [key]: val }));
  };

  const handleDownloadCsv = () => {
    downloadPlanningCsv(
      'shrinivesh-retirement-stress-test.csv',
      ['Scenario', 'Description', 'Corpus at Retirement (INR)', 'Final Balance (INR)', 'Outcome'],
      result.scenarios.map((s) => [
        s.name,
        s.description,
        Math.round(s.corpusAtRetirement),
        Math.round(s.finalBalance),
        s.sustained ? 'Sustained' : `Exhausted Age ${s.exhaustedAge}`,
      ])
    );
  };

  return (
    <CalculatorShell
      eyebrow={`Tools · Reproducible Seed #${result.seed} · 1,000 Log-Normal Paths`}
      title="Retirement Stress Test & Monte Carlo"
      description="Test your retirement plan against five deterministic shocks (low returns, high inflation, early crash, longevity) and 1,000 reproducible Monte Carlo paths."
      formulas={[
        'Accumulation compounds existing savings plus monthly SIP contributions up to retirement age.',
        'Early Crash scenario applies −25% in retirement Year 1 and −10% in Year 2 to model sequence-of-returns risk.',
        'Monte Carlo draws 1,000 log-normal annual returns using seeded Mulberry32 PRNG (#20260401) and Box-Muller transform.',
      ]}
      assumptions={[
        'Survival probabilities illustrate statistical dispersion under constant assumed return volatility and do not guarantee survival.',
        'Regime shifts, tax drag, sudden medical shocks, and dynamic spending cuts are excluded.',
        'Post-retirement volatility scales linearly between 4.0% (0% equity) and 16.5% (100% equity).',
      ]}
      onReset={() => setInputs(DEFAULT_STRESS_INPUTS)}
      onDownloadCsv={handleDownloadCsv}
      pdfFileName="shrinivesh-retirement-stress-test.pdf"
      getPdfSections={() => [
        {
          type: 'summary',
          title: 'User Inputs & Plan Assumptions',
          items: [
            { label: 'Current / Retirement Age', value: `${inputs.currentAge} / ${inputs.retirementAge} yrs` },
            { label: 'Current Savings', value: formatINR(inputs.currentSavings) },
            { label: 'Monthly SIP Till Retirement', value: formatINR(inputs.monthlySip) },
            { label: 'Current Monthly Expense', value: formatINR(inputs.currentMonthlyExpense) },
            { label: 'Inflation Rate', value: `${inputs.inflationPct}%` },
            { label: 'Pre-Ret / Post-Ret Return', value: `${inputs.preRetReturnPct}% / ${inputs.postRetReturnPct}%` },
            { label: 'Post-Ret Equity %', value: `${inputs.postRetEquityPct}%` },
            { label: 'MC Survival Probability', value: `${result.survivalRatePct.toFixed(1)}%` },
          ],
        },
        {
          type: 'table',
          title: 'Deterministic Shock Scenarios',
          headers: ['Scenario', 'Description', 'Corpus at Retirement', 'Final Balance', 'Outcome'],
          rows: result.scenarios.map((s) => [
            s.name,
            s.description,
            formatINR(s.corpusAtRetirement),
            formatINR(s.finalBalance),
            s.sustained ? 'Sustained' : `Exhausted Age ${s.exhaustedAge}`,
          ]),
        },
      ]}
    >
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left Inputs Panel */}
        <section className="rounded-xl border border-border-warm bg-surface p-5 space-y-4 lg:col-span-4">
          <h2 className="text-base font-bold text-ink">Plan Assumptions</h2>

          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1 text-xs">
              <span className="font-semibold text-ink">Current Age</span>
              <input
                type="number"
                min={18}
                max={75}
                value={inputs.currentAge}
                onChange={(e) => update('currentAge', Number(e.target.value) || 35)}
                className="h-9 w-full rounded-lg border border-border-warm bg-cream-subtle/50 px-2.5 text-sm font-medium text-ink tabular-nums focus:border-forest focus:bg-surface focus:outline-none"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-semibold text-ink">Retirement Age</span>
              <input
                type="number"
                min={inputs.currentAge + 1}
                max={85}
                value={inputs.retirementAge}
                onChange={(e) => update('retirementAge', Number(e.target.value) || 60)}
                className="h-9 w-full rounded-lg border border-border-warm bg-cream-subtle/50 px-2.5 text-sm font-medium text-ink tabular-nums focus:border-forest focus:bg-surface focus:outline-none"
              />
            </label>
          </div>

          <label className="block space-y-1 text-xs">
            <span className="flex items-center justify-between">
              <span className="font-semibold text-ink">Current Savings</span>
              <span className="text-forest font-medium tabular-nums">
                {formatCompactINR(inputs.currentSavings)}
              </span>
            </span>
            <input
              type="number"
              min={0}
              step={100000}
              value={inputs.currentSavings}
              onChange={(e) => update('currentSavings', Math.max(0, Number(e.target.value) || 0))}
              className="h-9 w-full rounded-lg border border-border-warm bg-cream-subtle/50 px-2.5 text-sm font-medium text-ink tabular-nums focus:border-forest focus:bg-surface focus:outline-none"
            />
          </label>

          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-ink">Monthly SIP Till Retirement (₹)</span>
            <input
              type="number"
              min={0}
              step={2500}
              value={inputs.monthlySip}
              onChange={(e) => update('monthlySip', Math.max(0, Number(e.target.value) || 0))}
              className="h-9 w-full rounded-lg border border-border-warm bg-cream-subtle/50 px-2.5 text-sm font-medium text-ink tabular-nums focus:border-forest focus:bg-surface focus:outline-none"
            />
          </label>

          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-ink">Current Monthly Expense (₹)</span>
            <input
              type="number"
              min={0}
              step={2500}
              value={inputs.currentMonthlyExpense}
              onChange={(e) =>
                update('currentMonthlyExpense', Math.max(0, Number(e.target.value) || 0))
              }
              className="h-9 w-full rounded-lg border border-border-warm bg-cream-subtle/50 px-2.5 text-sm font-medium text-ink tabular-nums focus:border-forest focus:bg-surface focus:outline-none"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1 text-xs">
              <span className="font-semibold text-ink">Inflation (%)</span>
              <input
                type="number"
                min={0}
                max={15}
                step={0.5}
                value={inputs.inflationPct}
                onChange={(e) => update('inflationPct', Math.max(0, Number(e.target.value) || 0))}
                className="h-9 w-full rounded-lg border border-border-warm bg-cream-subtle/50 px-2.5 text-sm font-medium text-ink tabular-nums focus:border-forest focus:bg-surface focus:outline-none"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-semibold text-ink">Retire Duration (yrs)</span>
              <input
                type="number"
                min={5}
                max={45}
                value={inputs.retirementDurationYears}
                onChange={(e) =>
                  update('retirementDurationYears', Math.max(5, Number(e.target.value) || 25))
                }
                className="h-9 w-full rounded-lg border border-border-warm bg-cream-subtle/50 px-2.5 text-sm font-medium text-ink tabular-nums focus:border-forest focus:bg-surface focus:outline-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1 text-xs">
              <span className="font-semibold text-ink">Pre-Ret Return (%)</span>
              <input
                type="number"
                min={0}
                max={25}
                step={0.5}
                value={inputs.preRetReturnPct}
                onChange={(e) =>
                  update('preRetReturnPct', Math.max(0, Number(e.target.value) || 0))
                }
                className="h-9 w-full rounded-lg border border-border-warm bg-cream-subtle/50 px-2.5 text-sm font-medium text-ink tabular-nums focus:border-forest focus:bg-surface focus:outline-none"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-semibold text-ink">Post-Ret Return (%)</span>
              <input
                type="number"
                min={0}
                max={20}
                step={0.5}
                value={inputs.postRetReturnPct}
                onChange={(e) =>
                  update('postRetReturnPct', Math.max(0, Number(e.target.value) || 0))
                }
                className="h-9 w-full rounded-lg border border-border-warm bg-cream-subtle/50 px-2.5 text-sm font-medium text-ink tabular-nums focus:border-forest focus:bg-surface focus:outline-none"
              />
            </label>
          </div>

          <SliderInput
            label="Post-Retirement Equity Allocation"
            value={inputs.postRetEquityPct}
            min={0}
            max={100}
            step={5}
            unit="percent"
            onChange={(val) => update('postRetEquityPct', val)}
            helper={`Estimated model volatility: ${result.modelVolatilityPct.toFixed(1)}% p.a.`}
          />
        </section>

        {/* Right Outputs */}
        <div className="space-y-5 lg:col-span-8">
          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
            <article className="rounded-xl border border-border-warm bg-surface p-4">
              <p className="text-xs text-muted">Base Corpus at Retirement</p>
              <p className="mt-1 text-xl font-bold text-ink tabular-nums">
                {formatCompactINR(result.baseCorpusAtRetirement)}
              </p>
            </article>
            <article className="rounded-xl bg-forest p-4 text-white">
              <p className="text-xs text-white/75">Simulated Survival Rate</p>
              <p className="mt-1 text-xl font-bold tabular-nums">
                {result.survivalRatePct.toFixed(1)}%
              </p>
              <p className="mt-0.5 text-[11px] text-white/70">
                {result.runs} runs (illustrative)
              </p>
            </article>
            <article className="rounded-xl border border-border-warm bg-surface p-4">
              <p className="text-xs text-muted">Median Final Corpus (P50)</p>
              <p className="mt-1 text-xl font-bold text-positive tabular-nums">
                {formatCompactINR(result.p50FinalCorpus)}
              </p>
            </article>
            <article className="rounded-xl border border-border-warm bg-surface p-4">
              <p className="text-xs text-muted">Downside Final Corpus (P10)</p>
              <p className="mt-1 text-xl font-bold text-gold-ink tabular-nums">
                {formatCompactINR(result.p10FinalCorpus)}
              </p>
            </article>
          </div>

          {/* 5-Scenario Stress Matrix Table */}
          <section className="rounded-xl border border-border-warm bg-surface overflow-hidden">
            <div className="border-b border-border-warm px-5 py-3.5">
              <h2 className="text-base font-bold text-ink">
                5-Scenario Deterministic Stress Matrix
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-xs">
                <thead className="bg-cream-subtle text-muted">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Scenario</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Corpus at Retirement</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Final Balance</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Outcome</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-warm/80">
                  {result.scenarios.map((row) => (
                    <tr key={row.key} className="hover:bg-cream-subtle/40">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-ink">{row.name}</p>
                        <p className="mt-0.5 text-[11px] text-muted">{row.description}</p>
                      </td>
                      <td className="px-4 py-3 text-right font-medium text-ink tabular-nums whitespace-nowrap">
                        {formatCompactINR(row.corpusAtRetirement)}
                      </td>
                      <td className="px-4 py-3 text-right font-medium text-ink tabular-nums whitespace-nowrap">
                        {formatCompactINR(row.finalBalance)}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <span
                          className={cn(
                            'font-semibold',
                            row.sustained ? 'text-positive' : 'text-negative'
                          )}
                        >
                          {row.sustained ? 'Sustained' : `Exhausted Age ${row.exhaustedAge}`}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Deterministic Trajectories Chart */}
          <section className="rounded-xl border border-border-warm bg-surface p-5">
            <h2 className="text-base font-bold text-ink">
              Stress Scenario Trajectories (Age-wise Corpus)
            </h2>
            <div className="mt-4 h-[280px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={result.trajectorySeries}
                  margin={{ top: 8, right: 12, left: 6, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e8e0d4" vertical={false} />
                  <XAxis
                    dataKey="ageLabel"
                    tick={{ fill: '#77766d', fontSize: 11 }}
                    tickLine={false}
                    axisLine={{ stroke: '#e8e0d4' }}
                    minTickGap={22}
                  />
                  <YAxis
                    tickFormatter={(v: number) => formatCompactINR(v)}
                    tick={{ fill: '#77766d', fontSize: 11 }}
                    tickLine={false}
                    axisLine={false}
                    width={76}
                  />
                  <Tooltip
                    formatter={(value, name) => [formatINR(Number(value)), String(name)]}
                    contentStyle={{
                      backgroundColor: '#ffffff',
                      borderColor: '#e8e0d4',
                      borderRadius: '10px',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                  <Line type="monotone" dataKey="base" name="Base Case" stroke="#193d35" strokeWidth={2.2} dot={false} />
                  <Line type="monotone" dataKey="earlyCrash" name="Early Crash" stroke="#d99a55" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="highInflation" name="High Inflation (+2%)" stroke="#a63a2b" strokeWidth={1.8} strokeDasharray="4 4" dot={false} />
                  <Line type="monotone" dataKey="lowReturn" name="Low Return (−2.5%)" stroke="#4a7c6f" strokeWidth={1.8} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Monte Carlo Percentile Fan Chart */}
          <section className="rounded-xl border border-border-warm bg-surface p-5">
            <div>
              <h2 className="text-base font-bold text-ink">
                Monte Carlo Percentile Fan (Post-Retirement 10th / 50th / 90th Percentile)
              </h2>
              <p className="mt-0.5 text-xs text-muted">
                Log-normal return model · Mean {inputs.postRetReturnPct}% · Volatility {result.modelVolatilityPct.toFixed(1)}% · Seed #{result.seed}
              </p>
            </div>
            <div className="mt-4 h-[270px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={result.monteCarloFan}
                  margin={{ top: 8, right: 12, left: 6, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e8e0d4" vertical={false} />
                  <XAxis
                    dataKey="ageLabel"
                    tick={{ fill: '#77766d', fontSize: 11 }}
                    tickLine={false}
                    axisLine={{ stroke: '#e8e0d4' }}
                    minTickGap={22}
                  />
                  <YAxis
                    tickFormatter={(v: number) => formatCompactINR(v)}
                    tick={{ fill: '#77766d', fontSize: 11 }}
                    tickLine={false}
                    axisLine={false}
                    width={76}
                  />
                  <Tooltip
                    formatter={(value, name) => [formatINR(Number(value)), String(name)]}
                    contentStyle={{
                      backgroundColor: '#ffffff',
                      borderColor: '#e8e0d4',
                      borderRadius: '10px',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                  <Line type="monotone" dataKey="p10" name="10th Percentile (Adverse)" stroke="#a63a2b" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="p50" name="50th Percentile (Median)" stroke="#193d35" strokeWidth={2.4} dot={false} />
                  <Line type="monotone" dataKey="p90" name="90th Percentile (Favourable)" stroke="#4a7c6f" strokeWidth={2} strokeDasharray="5 3" dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </section>
        </div>
      </div>
    </CalculatorShell>
  );
}
