import { useMemo, useState } from 'react';
import {
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import { CalculatorShell } from './CalculatorShell';
import { SliderInput } from './SliderInput';
import { cn } from '@/utils/cn';
import { formatCompactINR, formatINR } from '@/utils/currency';
import {
  ALLOCATION_PRESETS,
  calculateAssetAllocation,
  downloadPlanningCsv,
} from '@/utils/planningSuite';

const DEFAULT_EQUITY = 65;
const DEFAULT_DEBT = 25;
const DEFAULT_GOLD = 10;
const DEFAULT_AMOUNT = 2500000;
const DEFAULT_HORIZON = 10;

export function AssetAllocationTool() {
  const [equity, setEquity] = useState(DEFAULT_EQUITY);
  const [debt, setDebt] = useState(DEFAULT_DEBT);
  const [gold, setGold] = useState(DEFAULT_GOLD);
  const [amount, setAmount] = useState(DEFAULT_AMOUNT);
  const [horizonYears, setHorizonYears] = useState(DEFAULT_HORIZON);

  const result = useMemo(
    () => calculateAssetAllocation(equity, debt, gold, amount, horizonYears),
    [equity, debt, gold, amount, horizonYears]
  );

  const handleReset = () => {
    setEquity(DEFAULT_EQUITY);
    setDebt(DEFAULT_DEBT);
    setGold(DEFAULT_GOLD);
    setAmount(DEFAULT_AMOUNT);
    setHorizonYears(DEFAULT_HORIZON);
  };

  const handleDownloadCsv = () => {
    downloadPlanningCsv(
      'shrinivesh-asset-allocation.csv',
      ['Asset Class', 'Normalized Weight (%)', 'Rupee Allocation (INR)', 'Assumed Return (%)', 'Assumed Volatility (%)'],
      result.slices.map((s) => [
        s.name,
        s.weightPct.toFixed(1),
        Math.round(s.amount),
        s.expectedReturnPct.toFixed(1),
        s.volatilityPct.toFixed(1),
      ])
    );
  };

  return (
    <CalculatorShell
      eyebrow="Tools · Indicative long-term risk/return model"
      title="Portfolio Asset Allocation Model"
      description="Balance Indian equity, fixed income, and gold allocations to calibrate expected return, portfolio volatility, and rupee split."
      formulas={[
        'Inputs are normalized automatically so Equity + Debt + Gold = 100%.',
        'Blended Expected Return = Σ (weight_i × expected return_i).',
        'Estimated Volatility = √(Σ (weight_i × σ_i)²) assuming uncorrelated diagonal variance.',
      ]}
      assumptions={[
        'Equity: 12.0% p.a. (16.5% σ) · Debt / Fixed Income: 7.0% p.a. (4.0% σ) · Gold: 8.5% p.a. (12.0% σ).',
        'Realized returns, drawdowns, and cross-asset correlations vary substantially across market regimes.',
      ]}
      onReset={handleReset}
      onDownloadCsv={handleDownloadCsv}
      pdfFileName="shrinivesh-asset-allocation.pdf"
      getPdfSections={() => [
        {
          type: 'summary',
          title: 'User Inputs & Portfolio Summary',
          items: [
            { label: 'Entered Mix (Eq / Debt / Gold)', value: `${equity}% / ${debt}% / ${gold}%` },
            { label: 'Total Portfolio Amount', value: formatINR(amount) },
            { label: 'Investment Horizon', value: `${horizonYears} Years` },
            { label: 'Expected Blended Return', value: `${result.blendedReturnPct.toFixed(2)}% p.a.` },
            { label: 'Estimated Volatility', value: `${result.estimatedVolatilityPct.toFixed(2)}%` },
          ],
        },
        {
          type: 'table',
          title: 'Asset Class Breakdown',
          headers: ['Asset Class', 'Weight (%)', 'Allocation (INR)', 'Assumed Return (%)', 'Volatility (%)'],
          rows: result.slices.map((s) => [
            s.name,
            `${s.weightPct.toFixed(1)}%`,
            formatINR(s.amount),
            `${s.expectedReturnPct.toFixed(1)}%`,
            `${s.volatilityPct.toFixed(1)}%`,
          ]),
        },
      ]}
    >
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left Inputs Panel */}
        <section className="rounded-xl border border-border-warm bg-surface p-5 space-y-5 lg:col-span-5">
          <h2 className="text-base font-bold text-ink">Target Allocation Mix</h2>

          <div className="grid grid-cols-2 gap-2">
            {ALLOCATION_PRESETS.map((preset) => {
              const isActive =
                equity === preset.equity && debt === preset.debt && gold === preset.gold;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setEquity(preset.equity);
                    setDebt(preset.debt);
                    setGold(preset.gold);
                  }}
                  className={cn(
                    'rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors text-left',
                    isActive
                      ? 'border-forest bg-forest text-white'
                      : 'border-border-warm bg-cream-subtle/50 text-ink hover:border-forest/40'
                  )}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          <SliderInput
            label="Equity Allocation"
            value={equity}
            min={0}
            max={100}
            step={5}
            unit="percent"
            onChange={setEquity}
          />
          <SliderInput
            label="Debt / Fixed Income Allocation"
            value={debt}
            min={0}
            max={100}
            step={5}
            unit="percent"
            onChange={setDebt}
          />
          <SliderInput
            label="Gold Allocation"
            value={gold}
            min={0}
            max={100}
            step={5}
            unit="percent"
            onChange={setGold}
          />

          {Math.round(result.rawTotal) !== 100 ? (
            <p className="rounded-lg border border-gold/40 bg-gold/10 px-3 py-2 text-xs text-gold-ink">
              Entered weights sum to {result.rawTotal.toFixed(0)}%. Results below are automatically normalized to 100%.
            </p>
          ) : null}

          <div className="grid grid-cols-2 gap-3 pt-1">
            <label className="space-y-1 text-xs">
              <span className="flex items-center justify-between">
                <span className="font-semibold text-ink">Portfolio Amount</span>
                <span className="text-forest font-medium tabular-nums">
                  {formatCompactINR(amount)}
                </span>
              </span>
              <input
                type="number"
                min={0}
                step={100000}
                value={amount}
                onChange={(e) => setAmount(Math.max(0, Number(e.target.value) || 0))}
                className="h-10 w-full rounded-lg border border-border-warm bg-cream-subtle/50 px-3 text-sm font-medium text-ink tabular-nums focus:border-forest focus:bg-surface focus:outline-none"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-semibold text-ink">Horizon (Years)</span>
              <input
                type="number"
                min={1}
                max={40}
                value={horizonYears}
                onChange={(e) => setHorizonYears(Math.max(1, Math.min(40, Number(e.target.value) || 10)))}
                className="h-10 w-full rounded-lg border border-border-warm bg-cream-subtle/50 px-3 text-sm font-medium text-ink tabular-nums focus:border-forest focus:bg-surface focus:outline-none"
              />
            </label>
          </div>
        </section>

        {/* Right Outputs */}
        <div className="space-y-5 lg:col-span-7">
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            <article className="rounded-xl bg-forest p-4 text-white">
              <p className="text-xs text-white/75">Blended Expected Return</p>
              <p className="mt-1 text-2xl font-bold tabular-nums">
                {result.blendedReturnPct.toFixed(2)}%
              </p>
            </article>
            <article className="rounded-xl border border-border-warm bg-surface p-4">
              <p className="text-xs text-muted">Estimated Volatility</p>
              <p className="mt-1 text-2xl font-bold text-ink tabular-nums">
                {result.estimatedVolatilityPct.toFixed(1)}%
              </p>
              <p className="mt-0.5 text-[11px] text-muted">Annualized Std Dev</p>
            </article>
            <article className="rounded-xl border border-border-warm bg-surface p-4">
              <p className="text-xs text-muted">Projected {horizonYears}Y Value</p>
              <p className="mt-1 text-2xl font-bold text-positive tabular-nums">
                {formatCompactINR(result.projectedValue)}
              </p>
            </article>
          </div>

          <section className="rounded-xl border border-border-warm bg-surface p-5">
            <h2 className="text-base font-bold text-ink">
              Normalized Allocation &amp; Rupee Split
            </h2>
            <div className="mt-4 grid grid-cols-1 items-center gap-6 sm:grid-cols-2">
              <div className="h-[240px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={result.slices.filter((s) => s.weightPct > 0)}
                      dataKey="weightPct"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={62}
                      outerRadius={92}
                      paddingAngle={2}
                    >
                      {result.slices
                        .filter((s) => s.weightPct > 0)
                        .map((slice) => (
                          <Cell key={slice.key} fill={slice.color} />
                        ))}
                    </Pie>
                    <Tooltip
                      formatter={(val) => [`${Number(val).toFixed(1)}%`, 'Weight']}
                      contentStyle={{
                        backgroundColor: '#ffffff',
                        borderColor: '#e8e0d4',
                        borderRadius: '10px',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="divide-y divide-border-warm">
                {result.slices.map((slice) => (
                  <div key={slice.key} className="flex items-center justify-between gap-3 py-3">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="h-3 w-3 shrink-0 rounded-full"
                        style={{ backgroundColor: slice.color }}
                        aria-hidden="true"
                      />
                      <div>
                        <p className="text-sm font-semibold text-ink">
                          {slice.name} ({slice.weightPct.toFixed(1)}%)
                        </p>
                        <p className="text-[11px] text-muted tabular-nums">
                          {slice.expectedReturnPct}% return · {slice.volatilityPct}% σ
                        </p>
                      </div>
                    </div>
                    <p className="text-sm font-bold text-ink tabular-nums">
                      {formatINR(slice.amount)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>
      </div>
    </CalculatorShell>
  );
}
