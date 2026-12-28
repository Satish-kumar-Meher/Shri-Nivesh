import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ChartContainer,
  EmptyState,
  FinancialMetricCard,
  Select,
  TableSkeleton,
  Tabs,
} from '@/components/ui';
import { ResearchToolShell } from './ResearchToolShell';
import { SchemePicker } from './SchemePicker';
import { POPULAR_RESEARCH_PRESETS, useSchemeDetailsBatch } from './useSchemeDetailsBatch';
import { calculateNavRiskMetrics } from '@/utils/mfReturns';
import { detectDrawdownEvents } from '@/utils/researchMath';
import { formatNav, formatPercent } from '@/utils/currency';
import { formatDisplayDate } from '@/utils/date';
import { cn } from '@/utils/cn';
import type { DirectoryScheme } from '@/types';

export function CrashRecoveryTool() {
  const [searchParams, setSearchParams] = useSearchParams();
  const schemeCode = searchParams.get('fund') ?? '122639';
  const [planFilter, setPlanFilter] = useState<'All' | 'Direct' | 'Regular'>('Direct');
  const [minDepth, setMinDepth] = useState('10');

  const { details, isLoading } = useSchemeDetailsBatch([schemeCode]);
  const detail = details[0] ?? null;

  const threshold = Number.parseFloat(minDepth) || 10;

  const analysis = useMemo(() => {
    if (!detail || detail.points.length < 2) return null;
    const risk = calculateNavRiskMetrics(detail.points);
    const events = detectDrawdownEvents(detail.points, threshold);

    const series = risk.drawdownSeries;
    const step = Math.max(1, Math.floor(series.length / 320));
    const sampled = series.filter(
      (_, idx) => idx % step === 0 || idx === series.length - 1
    );

    return { risk, events, sampled };
  }, [detail, threshold]);

  const handleSelect = (s: DirectoryScheme) => {
    const next = new URLSearchParams(searchParams);
    next.set('fund', s.schemeCode);
    setSearchParams(next, { replace: true });
  };

  return (
    <ResearchToolShell
      eyebrow="Research Tool · Historical Drawdowns"
      title="Crash & recovery"
      description="Inspect every meaningful peak-to-trough decline across a mutual fund's verified NAV history — measuring depth, fall duration, recovery date, and time spent underwater without inventing crash dates."
      dataSourceLabel="Official AMFI NAVAll.txt + MFapi.in Historical Daily NAVs (Scheme NAV Series — not synthetic index)"
      methodologyPoints={[
        'Drawdown episodes are extracted algorithmically from the scheme’s actual ascending daily NAV series whenever price falls at least the selected threshold (e.g., −10%, −15%) below a running prior peak.',
        'Each episode remains open until daily NAV closes back at or above its prior peak; unrecovered declines are explicitly flagged "Not yet recovered".',
        'Recovery duration measures calendar days from the lowest trough back to the prior peak.',
      ]}
      assumptions={[
        'Episodes reflect this individual scheme’s actual history only (period covered is shown explicitly above).',
        'No synthetic market index is constructed; benchmark index crash comparison requires an official/licensed TRI index series.',
      ]}
    >
      <div className="rounded-xl border border-border-warm bg-surface p-4 sm:p-5 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex-1 min-w-0">
            <SchemePicker
              label="Select mutual fund scheme"
              planFilter={planFilter}
              growthOnly
              selectedCodes={[schemeCode]}
              maxSchemes={4}
              onSelect={handleSelect}
              quickSuggestions={POPULAR_RESEARCH_PRESETS}
            />
          </div>
          <div className="flex flex-wrap items-end gap-2 self-start shrink-0">
            <Select
              label="Minimum decline"
              value={minDepth}
              onChange={(e) => setMinDepth(e.target.value)}
              options={[
                { value: '5', label: '−5% or deeper' },
                { value: '10', label: '−10% or deeper' },
                { value: '15', label: '−15% or deeper' },
                { value: '20', label: '−20% or deeper' },
              ]}
            />
            <Tabs
              variant="segmented"
              ariaLabel="Plan filter"
              value={planFilter}
              onChange={setPlanFilter}
              options={[
                { value: 'Direct', label: 'Direct' },
                { value: 'Regular', label: 'Regular' },
              ]}
            />
          </div>
        </div>

        {detail ? (
          <p className="rounded-lg border border-border-warm bg-cream-subtle px-3.5 py-2 text-xs text-ink">
            Analyzing scheme NAV history:{' '}
            <span className="font-semibold text-forest">{detail.scheme.fullName}</span> · Covered:{' '}
            {formatDisplayDate(detail.inceptionDate)} – {formatDisplayDate(detail.latestDate)} (
            {detail.points.length.toLocaleString('en-IN')} observations)
          </p>
        ) : null}
      </div>

      {isLoading ? (
        <TableSkeleton rows={5} />
      ) : !analysis ? (
        <EmptyState
          title="Insufficient NAV history"
          description="Select a scheme with historical daily NAV records to analyze drawdown episodes."
        />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <FinancialMetricCard
              label="Maximum Drawdown"
              value={formatPercent(analysis.risk.maxDrawdownPct)}
              subtitle={
                analysis.risk.maxDrawdownPeakDate && analysis.risk.maxDrawdownTroughDate
                  ? `${formatDisplayDate(analysis.risk.maxDrawdownPeakDate)} → ${formatDisplayDate(analysis.risk.maxDrawdownTroughDate)}`
                  : 'No decline'
              }
              tone={(analysis.risk.maxDrawdownPct ?? 0) < -10 ? 'negative' : 'default'}
            />
            <FinancialMetricCard
              label={`Episodes ≥ ${threshold}% Drop`}
              value={`${analysis.events.length}`}
              subtitle="Distinct peak-to-peak cycles"
            />
            <FinancialMetricCard
              label="Annualized Volatility"
              value={formatPercent(analysis.risk.annualizedVolatilityPct)}
              subtitle="Daily std dev × √252"
            />
            <FinancialMetricCard
              label="Worst Event Recovery"
              value={
                analysis.events[0]?.isRecovered
                  ? `${analysis.events[0].recoveryDays} days`
                  : analysis.events.length > 0
                    ? 'Not yet recovered'
                    : '—'
              }
              subtitle={
                analysis.events[0]?.recoveryDate
                  ? `Regained peak ${formatDisplayDate(analysis.events[0].recoveryDate)}`
                  : 'Trough to prior peak'
              }
            />
          </div>

          <ChartContainer
            title="Full Drawdown Curve (Underwater Chart)"
            subtitle="Continuous percentage decline from highest prior daily NAV recorded"
            heightClass="h-64 sm:h-72"
            provenance={detail?.source || 'AMFI / MFapi.in'}
          >
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={analysis.sampled} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
                <defs>
                  <linearGradient id="crashFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#9e3f3b" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#9e3f3b" stopOpacity={0.03} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#e8e0d4" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="date"
                  tickFormatter={(v: string) => v.slice(0, 4)}
                  tick={{ fill: '#77766d', fontSize: 11 }}
                  tickLine={false}
                  axisLine={{ stroke: '#e8e0d4' }}
                  minTickGap={52}
                />
                <YAxis
                  domain={['auto', 0]}
                  tickFormatter={(v: number) => `${v.toFixed(0)}%`}
                  tick={{ fill: '#77766d', fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  width={50}
                />
                <Tooltip
                  labelFormatter={(l: unknown) =>
                    typeof l === 'string' ? formatDisplayDate(l) : String(l ?? '')
                  }
                  formatter={(v: unknown) => [
                    typeof v === 'number' ? formatPercent(v) : String(v ?? ''),
                    'Drawdown',
                  ]}
                  contentStyle={{
                    backgroundColor: '#ffffff',
                    borderColor: '#e8e0d4',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="drawdownPct"
                  stroke="#9e3f3b"
                  strokeWidth={1.75}
                  fill="url(#crashFill)"
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </ChartContainer>

          <div className="rounded-xl border border-border-warm bg-surface overflow-hidden">
            <div className="border-b border-border-warm px-4 py-4 sm:px-6">
              <h2 className="text-base font-semibold text-ink">
                Historical Drawdown Episodes (Sorted Deepest First)
              </h2>
              <p className="text-xs text-muted">
                Every decline of {threshold}% or more observed inside the scheme’s actual daily NAV dataset.
              </p>
            </div>
            {analysis.events.length === 0 ? (
              <p className="px-6 py-8 text-center text-sm text-muted">
                No declines of {threshold}% or more occurred during the available history. Try lowering the minimum decline threshold.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead className="border-b border-border-warm bg-cream-subtle text-xs font-semibold text-muted-strong">
                    <tr>
                      <th className="px-4 py-2.5 sm:px-6">Peak Date (NAV)</th>
                      <th className="px-3 py-2.5">Trough Date (NAV)</th>
                      <th className="px-3 py-2.5 text-right">Decline</th>
                      <th className="px-3 py-2.5 text-right">Fall Duration</th>
                      <th className="px-3 py-2.5">Recovery Date</th>
                      <th className="px-4 py-2.5 text-right sm:px-6">Total Underwater</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-warm text-xs">
                    {analysis.events.map((ev) => (
                      <tr key={ev.id} className="hover:bg-cream-subtle/60">
                        <td className="px-4 py-3 sm:px-6 whitespace-nowrap tabular-nums">
                          <span className="font-medium text-ink">{formatDisplayDate(ev.peakDate)}</span>
                          <span className="block text-[11px] text-muted">{formatNav(ev.peakNav)}</span>
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap tabular-nums">
                          <span className="font-medium text-ink">{formatDisplayDate(ev.troughDate)}</span>
                          <span className="block text-[11px] text-muted">{formatNav(ev.troughNav)}</span>
                        </td>
                        <td className="px-3 py-3 text-right font-semibold text-[#9e3f3b] tabular-nums whitespace-nowrap">
                          {formatPercent(ev.drawdownPct)}
                        </td>
                        <td className="px-3 py-3 text-right text-muted-strong tabular-nums whitespace-nowrap">
                          {ev.fallDays} days
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap tabular-nums">
                          <span
                            className={cn(
                              ev.isRecovered ? 'text-forest font-medium' : 'text-gold-ink font-semibold'
                            )}
                          >
                            {ev.recoveryDate ? formatDisplayDate(ev.recoveryDate) : 'Not yet recovered'}
                          </span>
                          {ev.recoveryDays !== null ? (
                            <span className="block text-[11px] text-muted">
                              +{ev.recoveryDays}d after low
                            </span>
                          ) : null}
                        </td>
                        <td className="px-4 py-3 text-right font-medium text-ink tabular-nums whitespace-nowrap sm:px-6">
                          {ev.totalUnderwaterDays !== null ? `${ev.totalUnderwaterDays} days` : 'Ongoing'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </ResearchToolShell>
  );
}
