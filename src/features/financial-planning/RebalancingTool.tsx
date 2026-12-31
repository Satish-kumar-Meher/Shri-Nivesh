import { useMemo, useState } from 'react';
import { CalculatorShell } from './CalculatorShell';
import { cn } from '@/utils/cn';
import { formatCompactINR, formatINR } from '@/utils/currency';
import {
  DEFAULT_REBALANCE_ASSETS,
  calculateRebalancing,
  downloadPlanningCsv,
  type RebalanceAssetInput,
} from '@/utils/planningSuite';

const DEFAULT_FRESH_CASH = 200000;
const DEFAULT_DRIFT_BAND = 5;

export function RebalancingTool() {
  const [assets, setAssets] = useState<RebalanceAssetInput[]>(DEFAULT_REBALANCE_ASSETS);
  const [freshCash, setFreshCash] = useState(DEFAULT_FRESH_CASH);
  const [driftBandPct, setDriftBandPct] = useState(DEFAULT_DRIFT_BAND);
  const [inflowOnly, setInflowOnly] = useState(false);

  const result = useMemo(
    () => calculateRebalancing(assets, freshCash, driftBandPct, inflowOnly),
    [assets, freshCash, driftBandPct, inflowOnly]
  );

  const updateAsset = (
    id: RebalanceAssetInput['id'],
    field: 'currentValue' | 'targetPct',
    value: number
  ) => {
    setAssets((prev) =>
      prev.map((a) => (a.id === id ? { ...a, [field]: Math.max(0, value) } : a))
    );
  };

  const handleReset = () => {
    setAssets(DEFAULT_REBALANCE_ASSETS);
    setFreshCash(DEFAULT_FRESH_CASH);
    setDriftBandPct(DEFAULT_DRIFT_BAND);
    setInflowOnly(false);
  };

  const handleDownloadCsv = () => {
    downloadPlanningCsv(
      'shrinivesh-rebalancing-plan.csv',
      ['Asset Class', 'Current Value (INR)', 'Current %', 'Target %', 'Drift %', 'Action', 'Amount (INR)', 'Post-Action %'],
      result.rows.map((r) => [
        r.label,
        Math.round(r.currentValue),
        r.currentPct.toFixed(1),
        r.targetPct.toFixed(1),
        r.driftPct.toFixed(1),
        r.actionType,
        Math.abs(r.deltaAmount),
        r.postActionPct.toFixed(1),
      ])
    );
  };

  return (
    <CalculatorShell
      eyebrow="Tools · Threshold band & inflow-only modes"
      title="Asset Allocation Rebalancing"
      description="Detect allocation drift against your target policy bands and compute exact buy/sell amounts or tax-efficient cash-inflow-only rebalancing."
      formulas={[
        'Full Rebalance: Target Value = (Current Total + Fresh Inflow) × Normalized Target %, Action = Target Value − Current Value.',
        'Inflow-Only Mode: Allocates fresh cash proportionally across underweight assets without selling overweight holdings.',
      ]}
      assumptions={[
        'Inflow-only rebalancing helps minimize capital gains tax and exit loads when fresh contributions are available.',
        'Target weights are normalized automatically to 100% if entered percentages do not sum to 100%.',
      ]}
      onReset={handleReset}
      onDownloadCsv={handleDownloadCsv}
      pdfFileName="shrinivesh-rebalancing-plan.pdf"
      getPdfSections={() => [
        {
          type: 'summary',
          title: 'Rebalancing Parameters',
          items: [
            { label: 'Current Portfolio Total', value: formatINR(result.currentTotal) },
            { label: 'Fresh Cash Inflow', value: formatINR(freshCash) },
            { label: 'Drift Tolerance Band', value: `+/- ${driftBandPct}%` },
            { label: 'Rebalance Mode', value: inflowOnly ? 'Inflow-Only' : 'Full Rebalance' },
          ],
        },
        {
          type: 'table',
          title: 'Asset Rebalancing Action Plan',
          headers: ['Asset Class', 'Current Value', 'Current %', 'Target %', 'Action', 'Amount', 'Post-Action %'],
          rows: result.rows.map((r) => [
            r.label,
            formatINR(r.currentValue),
            `${r.currentPct.toFixed(1)}%`,
            `${r.targetPct.toFixed(1)}%`,
            r.actionType,
            formatINR(Math.abs(r.deltaAmount)),
            `${r.postActionPct.toFixed(1)}%`,
          ]),
        },
      ]}
    >
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left Inputs Panel */}
        <section className="rounded-xl border border-border-warm bg-surface p-5 space-y-4 lg:col-span-5">
          <h2 className="text-base font-bold text-ink">Current Holdings &amp; Target Weights</h2>

          <div className="divide-y divide-border-warm">
            {assets.map((asset) => (
              <div key={asset.id} className="space-y-2 py-3 first:pt-1">
                <p className="text-xs font-bold text-ink">{asset.label}</p>
                <div className="grid grid-cols-3 gap-2.5">
                  <label className="col-span-2 space-y-1 text-[11px]">
                    <span className="text-muted">Current Value (₹)</span>
                    <input
                      type="number"
                      min={0}
                      step={25000}
                      value={asset.currentValue}
                      onChange={(e) =>
                        updateAsset(asset.id, 'currentValue', Number(e.target.value) || 0)
                      }
                      className="h-9 w-full rounded-lg border border-border-warm bg-cream-subtle/50 px-2.5 text-sm font-medium text-ink tabular-nums focus:border-forest focus:bg-surface focus:outline-none"
                    />
                  </label>
                  <label className="space-y-1 text-[11px]">
                    <span className="text-muted">Target %</span>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step={1}
                      value={asset.targetPct}
                      onChange={(e) =>
                        updateAsset(asset.id, 'targetPct', Number(e.target.value) || 0)
                      }
                      className="h-9 w-full rounded-lg border border-border-warm bg-cream-subtle/50 px-2.5 text-sm font-medium text-ink tabular-nums focus:border-forest focus:bg-surface focus:outline-none"
                    />
                  </label>
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 items-end gap-3 pt-1">
            <label className="space-y-1 text-xs">
              <span className="flex items-center justify-between gap-2">
                <span className="font-semibold text-ink whitespace-nowrap">Fresh Cash</span>
                <span className="font-medium text-forest tabular-nums whitespace-nowrap shrink-0">
                  {formatCompactINR(freshCash)}
                </span>
              </span>
              <input
                type="number"
                min={0}
                step={25000}
                value={freshCash}
                onChange={(e) => setFreshCash(Math.max(0, Number(e.target.value) || 0))}
                className="h-10 w-full rounded-lg border border-border-warm bg-cream-subtle/50 px-3 text-sm font-medium text-ink tabular-nums focus:border-forest focus:bg-surface focus:outline-none"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-semibold text-ink">Drift Alert Band (±%)</span>
              <input
                type="number"
                min={0.5}
                max={20}
                step={0.5}
                value={driftBandPct}
                onChange={(e) => setDriftBandPct(Math.max(0.5, Number(e.target.value) || 5))}
                className="h-10 w-full rounded-lg border border-border-warm bg-cream-subtle/50 px-3 text-sm font-medium text-ink tabular-nums focus:border-forest focus:bg-surface focus:outline-none"
              />
            </label>
          </div>

          <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-border-warm bg-cream-subtle/50 p-3 text-xs leading-relaxed text-ink">
            <input
              type="checkbox"
              checked={inflowOnly}
              onChange={(e) => setInflowOnly(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-border-warm accent-[#193d35]"
            />
            <span>
              Inflow-only rebalancing (avoid selling overweight assets to minimize capital gains tax)
            </span>
          </label>
        </section>

        {/* Right Output Panel */}
        <div className="space-y-5 lg:col-span-7">
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            <article className="rounded-xl border border-border-warm bg-surface p-4">
              <p className="text-xs text-muted">Current Portfolio</p>
              <p className="mt-1 text-xl font-bold text-ink tabular-nums">
                {formatINR(result.currentTotal)}
              </p>
            </article>
            <article className="rounded-xl border border-border-warm bg-surface p-4">
              <p className="text-xs text-muted">Post-Inflow Portfolio</p>
              <p className="mt-1 text-xl font-bold text-forest tabular-nums">
                {formatINR(result.postInflowTotal)}
              </p>
            </article>
            <article
              className={cn(
                'rounded-xl border p-4',
                result.rebalanceTriggered
                  ? 'border-gold/50 bg-gold/10'
                  : 'border-border-warm bg-surface'
              )}
            >
              <p className="text-xs text-muted">Band Drift Status</p>
              <p
                className={cn(
                  'mt-1 text-base font-bold',
                  result.rebalanceTriggered ? 'text-gold-ink' : 'text-positive'
                )}
              >
                {result.rebalanceTriggered ? 'Rebalance Triggered' : 'Within Policy Band'}
              </p>
              <p className="mt-0.5 text-[11px] text-muted tabular-nums">
                Max drift: ±{result.maxAbsDriftPct.toFixed(1)}%
              </p>
            </article>
          </div>

          <section className="rounded-xl border border-border-warm bg-surface overflow-hidden">
            <div className="border-b border-border-warm px-5 py-3.5">
              <h2 className="text-base font-bold text-ink">
                Actionable Rebalancing Plan ({inflowOnly ? 'Inflow-Only' : 'Full Rebalance'})
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-left text-xs">
                <thead className="bg-cream-subtle text-muted">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Asset Class</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Current %</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Target %</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Drift</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-warm/80">
                  {result.rows.map((row) => (
                    <tr key={row.id} className="hover:bg-cream-subtle/40">
                      <td className="px-4 py-3.5 font-semibold text-ink">{row.label}</td>
                      <td className="px-3 py-3.5 text-right text-ink tabular-nums">
                        {row.currentPct.toFixed(1)}%
                      </td>
                      <td className="px-3 py-3.5 text-right text-muted-strong tabular-nums">
                        {row.targetPct.toFixed(1)}%
                      </td>
                      <td
                        className={cn(
                          'px-3 py-3.5 text-right font-medium tabular-nums',
                          row.breachesBand ? 'text-gold-ink' : 'text-muted-strong'
                        )}
                      >
                        {row.driftPct > 0 ? `+${row.driftPct.toFixed(1)}%` : `${row.driftPct.toFixed(1)}%`}
                      </td>
                      <td
                        className={cn(
                          'px-4 py-3.5 text-right font-bold tabular-nums whitespace-nowrap',
                          row.actionType === 'Buy'
                            ? 'text-positive'
                            : row.actionType === 'Sell'
                              ? 'text-negative'
                              : 'text-muted'
                        )}
                      >
                        {row.actionType === 'Hold'
                          ? 'Hold'
                          : `${row.actionType} ${formatINR(Math.abs(row.deltaAmount))}`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </div>
    </CalculatorShell>
  );
}
