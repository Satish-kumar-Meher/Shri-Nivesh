import { useMemo, useState } from 'react';
import { CalculatorShell } from './CalculatorShell';
import { formatCompactINR, formatINR } from '@/utils/currency';
import {
  SWP_MATRIX_RETURNS,
  buildSwpSustainabilityMatrix,
  downloadPlanningCsv,
} from '@/utils/planningSuite';
import { cn } from '@/utils/cn';

const DEFAULT_CORPUS = 10000000;
const DEFAULT_INFLATION = 6;
const DEFAULT_HORIZON = 30;

export function SwpSustainabilityTool() {
  const [corpus, setCorpus] = useState(DEFAULT_CORPUS);
  const [inflationPct, setInflationPct] = useState(DEFAULT_INFLATION);
  const [horizonYears, setHorizonYears] = useState(DEFAULT_HORIZON);

  const matrix = useMemo(
    () => buildSwpSustainabilityMatrix(corpus, inflationPct, horizonYears),
    [corpus, inflationPct, horizonYears]
  );

  const handleReset = () => {
    setCorpus(DEFAULT_CORPUS);
    setInflationPct(DEFAULT_INFLATION);
    setHorizonYears(DEFAULT_HORIZON);
  };

  const handleDownloadCsv = () => {
    downloadPlanningCsv(
      'shrinivesh-swp-sustainability.csv',
      [
        'Initial SWR (%)',
        'Starting Monthly Withdrawal (INR)',
        ...SWP_MATRIX_RETURNS.map((r) => `${r}% p.a. Return`),
      ],
      matrix.map((row) => [
        `${row.swrPct}%`,
        Math.round(row.initialMonthlyWithdrawal),
        ...row.cells.map((c) => c.label),
      ])
    );
  };

  return (
    <CalculatorShell
      eyebrow="Tools · Deterministic longevity grid"
      title="SWP Sustainability Matrix"
      description="Evaluate how long your retirement corpus survives across initial withdrawal rates (3%–8%) and expected annual portfolio returns with inflation-adjusted withdrawals."
      formulas={[
        'Monthly compounding uses nominal monthly rate r = annual return / 12 with end-of-month withdrawal.',
        'Withdrawals step up every 12 months by the specified annual inflation rate.',
        'Each cell runs a non-negative balance simulation until exhaustion or the target horizon.',
      ]}
      assumptions={[
        'Returns are assumed smooth every month; early bear markets can shorten real-world survival substantially.',
        'Capital gains taxes and exit loads on redemptions are not deducted.',
      ]}
      onReset={handleReset}
      onDownloadCsv={handleDownloadCsv}
      pdfFileName="shrinivesh-swp-sustainability.pdf"
      getPdfSections={() => [
        {
          type: 'summary',
          title: 'Sustainability Parameters',
          items: [
            { label: 'Starting Corpus', value: formatINR(corpus) },
            { label: 'Annual Inflation', value: `${inflationPct}%` },
            { label: 'Target Horizon', value: `${horizonYears} Years` },
          ],
        },
        {
          type: 'table',
          title: 'SWP Sustainability Matrix',
          headers: [
            'Initial SWR (%)',
            'Starting Monthly',
            ...SWP_MATRIX_RETURNS.map((r) => `${r}% Return`),
          ],
          rows: matrix.map((row) => [
            `${row.swrPct}%`,
            formatINR(row.initialMonthlyWithdrawal),
            ...row.cells.map((c) => c.label),
          ]),
        },
      ]}
    >
      <section className="rounded-xl border border-border-warm bg-surface p-5">
        <h2 className="text-base font-bold text-ink">Sustainability Parameters</h2>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <label className="space-y-1.5 text-xs">
            <span className="flex items-center justify-between">
              <span className="font-semibold text-ink">Starting Corpus</span>
              <span className="font-medium text-forest tabular-nums">
                {formatCompactINR(corpus)}
              </span>
            </span>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted">
                ₹
              </span>
              <input
                type="number"
                min={100000}
                step={500000}
                value={corpus}
                onChange={(e) => setCorpus(Math.max(0, Number(e.target.value) || 0))}
                className="h-10 w-full rounded-lg border border-border-warm bg-cream-subtle/50 pl-7 pr-3 text-sm font-medium text-ink tabular-nums focus:border-forest focus:bg-surface focus:outline-none focus:ring-2 focus:ring-forest/15"
              />
            </div>
          </label>

          <label className="space-y-1.5 text-xs">
            <span className="font-semibold text-ink">Annual Withdrawal Inflation (%)</span>
            <input
              type="number"
              min={0}
              max={15}
              step={0.5}
              value={inflationPct}
              onChange={(e) => setInflationPct(Math.max(0, Number(e.target.value) || 0))}
              className="h-10 w-full rounded-lg border border-border-warm bg-cream-subtle/50 px-3 text-sm font-medium text-ink tabular-nums focus:border-forest focus:bg-surface focus:outline-none focus:ring-2 focus:ring-forest/15"
            />
          </label>

          <label className="space-y-1.5 text-xs">
            <span className="font-semibold text-ink">Target Horizon (Years)</span>
            <input
              type="number"
              min={5}
              max={50}
              step={1}
              value={horizonYears}
              onChange={(e) => setHorizonYears(Math.max(5, Math.min(50, Number(e.target.value) || 30)))}
              className="h-10 w-full rounded-lg border border-border-warm bg-cream-subtle/50 px-3 text-sm font-medium text-ink tabular-nums focus:border-forest focus:bg-surface focus:outline-none focus:ring-2 focus:ring-forest/15"
            />
          </label>
        </div>
      </section>

      <section className="rounded-xl border border-border-warm bg-surface overflow-hidden">
        <div className="border-b border-border-warm px-5 py-4">
          <h2 className="text-base font-bold text-ink">
            Corpus Survival Matrix (Target: {horizonYears} Years at {inflationPct}% Inflation)
          </h2>
          <p className="mt-0.5 text-xs text-muted">
            Each cell shows whether the corpus lasts the full horizon or the exact year it exhausts.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead className="bg-cream-subtle text-muted">
              <tr>
                <th className="px-4 py-3 font-semibold">Initial SWR (Monthly ₹)</th>
                {SWP_MATRIX_RETURNS.map((r) => (
                  <th key={r} className="px-3 py-3 text-center font-semibold tabular-nums">
                    {r}% p.a. Return
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border-warm/80">
              {matrix.map((row) => (
                <tr key={row.swrPct}>
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <span className="font-bold text-ink tabular-nums">{row.swrPct}%</span>{' '}
                    <span className="text-muted tabular-nums">
                      ({formatINR(row.initialMonthlyWithdrawal)}/mo)
                    </span>
                  </td>
                  {row.cells.map((cell) => {
                    const isBorderline =
                      !cell.survivesHorizon && cell.yearsLasted >= horizonYears * 0.7;
                    return (
                      <td
                        key={`${row.swrPct}-${cell.returnPct}`}
                        className={cn(
                          'px-3 py-3.5 text-center font-semibold tabular-nums whitespace-nowrap',
                          cell.survivesHorizon
                            ? 'bg-forest/8 text-forest'
                            : isBorderline
                              ? 'bg-gold/15 text-gold-ink'
                              : 'bg-negative/8 text-negative'
                        )}
                      >
                        {cell.label}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </CalculatorShell>
  );
}
