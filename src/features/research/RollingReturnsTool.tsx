import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ChartContainer,
  EmptyState,
  FinancialMetricCard,
  Input,
  TableSkeleton,
  Tabs,
} from '@/components/ui';
import { ResearchToolShell } from './ResearchToolShell';
import { SchemePicker } from './SchemePicker';
import { POPULAR_RESEARCH_PRESETS, useSchemeDetailsBatch } from './useSchemeDetailsBatch';
import { calculateRollingReturns } from '@/utils/researchMath';
import { formatPercent } from '@/utils/currency';
import { formatDisplayDate } from '@/utils/date';
import type { DirectoryScheme } from '@/types';

const WINDOW_OPTIONS = [1, 3, 5, 10] as const;

export function RollingReturnsTool() {
  const [searchParams, setSearchParams] = useSearchParams();
  const schemeCode = searchParams.get('fund') ?? '122639';
  const [planFilter, setPlanFilter] = useState<'All' | 'Direct' | 'Regular'>('Direct');
  const [windowYears, setWindowYears] = useState<number>(3);
  const [targetPct, setTargetPct] = useState('12');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const { details, isLoading } = useSchemeDetailsBatch([schemeCode]);
  const detail = details[0] ?? null;

  const parsedTarget = Number.parseFloat(targetPct);
  const validTarget = Number.isFinite(parsedTarget) ? parsedTarget : null;

  const rolling = useMemo(() => {
    if (!detail) return null;
    return calculateRollingReturns(
      detail.points,
      windowYears,
      validTarget,
      startDate || undefined,
      endDate || undefined
    );
  }, [detail, windowYears, validTarget, startDate, endDate]);

  const handleSelect = (s: DirectoryScheme) => {
    const next = new URLSearchParams(searchParams);
    next.set('fund', s.schemeCode);
    setSearchParams(next, { replace: true });
  };

  return (
    <ResearchToolShell
      eyebrow="Research Tool · Return Consistency"
      title="Rolling returns"
      description="Evaluate consistency across every overlapping 1Y, 3Y, 5Y, or 10Y stretch in a fund’s real history instead of relying on a single trailing start date."
      dataSourceLabel="Official AMFI NAVAll.txt + MFapi.in Historical Daily NAVs"
      methodologyPoints={[
        'For every sampled business day inside your selected date range, the engine computes annualized CAGR forward exactly N years (snapping forward to the next trading day if holiday).',
        'Overlapping windows reduce start-date luck, though consecutive windows share most trading days and are therefore not statistically independent.',
        'Longer horizons (e.g. 10-year rolling) are strictly refused when a fund’s available history is shorter than N years.',
      ]}
      assumptions={[
        'Benchmark-beating percentages require an official/licensed TRI benchmark series and are replaced here by your editable target return hurdle (% p.a.).',
        'All calculations derive strictly from historical Growth NAV price movements.',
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
          <Tabs
            variant="segmented"
            ariaLabel="Plan filter"
            value={planFilter}
            onChange={setPlanFilter}
            className="self-start shrink-0 sm:mt-6"
            options={[
              { value: 'Direct', label: 'Direct' },
              { value: 'Regular', label: 'Regular' },
            ]}
          />
        </div>

        {detail ? (
          <p className="rounded-lg border border-border-warm bg-cream-subtle px-3.5 py-2 text-xs text-ink">
            Active scheme:{' '}
            <span className="font-semibold text-forest">{detail.scheme.fullName}</span> · History:{' '}
            {formatDisplayDate(detail.inceptionDate)} – {formatDisplayDate(detail.latestDate)}
          </p>
        ) : null}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 border-t border-border-warm pt-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-ink">Rolling window</label>
            <div className="flex rounded-lg border border-border-warm bg-cream-subtle p-1">
              {WINDOW_OPTIONS.map((yr) => (
                <button
                  key={yr}
                  type="button"
                  onClick={() => setWindowYears(yr)}
                  aria-pressed={windowYears === yr}
                  className={
                    windowYears === yr
                      ? 'flex-1 rounded-md bg-forest px-2 py-1.5 text-xs font-semibold text-surface'
                      : 'flex-1 rounded-md px-2 py-1.5 text-xs font-medium text-muted-strong hover:text-ink'
                  }
                >
                  {yr}Y
                </button>
              ))}
            </div>
          </div>

          <Input
            label="Target return hurdle (% p.a.)"
            type="number"
            step={1}
            value={targetPct}
            onChange={(e) => setTargetPct(e.target.value)}
          />
          <Input
            label="Start date (optional)"
            type="date"
            min={detail?.inceptionDate ?? undefined}
            max={detail?.latestDate ?? undefined}
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
          <Input
            label="End date (optional)"
            type="date"
            min={startDate || detail?.inceptionDate || undefined}
            max={detail?.latestDate ?? undefined}
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
          />
        </div>
      </div>

      {isLoading ? (
        <TableSkeleton rows={4} />
      ) : !rolling ? (
        <EmptyState
          title={`Insufficient history for ${windowYears}-year rolling returns`}
          description={
            detail
              ? `${detail.scheme.fullName} has NAV history starting ${formatDisplayDate(detail.inceptionDate)}. Choose a shorter rolling window (e.g. 1Y or 3Y) or select an older fund.`
              : 'Select a valid mutual fund scheme above.'
          }
        />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <FinancialMetricCard
              label={`Average ${windowYears}Y Rolling`}
              value={formatPercent(rolling.meanPct, { signed: true })}
              subtitle={`Median: ${formatPercent(rolling.medianPct, { signed: true })} · σ ${formatPercent(rolling.stdDevPct)}`}
              tone={rolling.meanPct >= 0 ? 'positive' : 'negative'}
            />
            <FinancialMetricCard
              label="Range (Min / Max)"
              value={`${formatPercent(rolling.minPct, { decimals: 1 })} – ${formatPercent(rolling.maxPct, { decimals: 1 })}`}
              subtitle={`${rolling.observationCount.toLocaleString('en-IN')} overlapping windows`}
            />
            <FinancialMetricCard
              label="% Positive Windows"
              value={formatPercent(rolling.positivePct, { decimals: 1 })}
              subtitle="Periods with CAGR > 0%"
              tone={rolling.positivePct >= 80 ? 'positive' : 'default'}
            />
            <FinancialMetricCard
              label={validTarget !== null ? `% ≥ ${validTarget}% Target` : 'Target Hurdle'}
              value={
                rolling.aboveTargetPct !== null
                  ? formatPercent(rolling.aboveTargetPct, { decimals: 1 })
                  : '—'
              }
              subtitle="Rolling periods beating hurdle"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <ChartContainer
              title={`${windowYears}-Year Rolling CAGR Over Time`}
              subtitle="Plotted against each rolling window's end date"
              heightClass="h-72"
              provenance={detail?.source || 'AMFI / MFapi.in'}
            >
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={rolling.timeSeries} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
                  <CartesianGrid stroke="#e8e0d4" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="date"
                    tickFormatter={(v: string) => v.slice(0, 4)}
                    tick={{ fill: '#77766d', fontSize: 11 }}
                    tickLine={false}
                    axisLine={{ stroke: '#e8e0d4' }}
                    minTickGap={48}
                  />
                  <YAxis
                    tickFormatter={(v: number) => `${v.toFixed(0)}%`}
                    tick={{ fill: '#77766d', fontSize: 11 }}
                    tickLine={false}
                    axisLine={false}
                    width={48}
                  />
                  <ReferenceLine y={0} stroke="#77766d" strokeDasharray="2 2" />
                  {validTarget !== null ? (
                    <ReferenceLine y={validTarget} stroke="#d99a55" strokeDasharray="4 4" />
                  ) : null}
                  <Tooltip
                    labelFormatter={(l: unknown) =>
                      typeof l === 'string' ? `Ended ${formatDisplayDate(l)}` : String(l ?? '')
                    }
                    formatter={(v: unknown) => [
                      typeof v === 'number' ? formatPercent(v, { signed: true }) : String(v ?? ''),
                      `${windowYears}Y CAGR`,
                    ]}
                    contentStyle={{
                      backgroundColor: '#ffffff',
                      borderColor: '#e8e0d4',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="cagrPct"
                    stroke="#193d35"
                    strokeWidth={2}
                    dot={false}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </ChartContainer>

            <ChartContainer
              title="Return Distribution (% of Windows)"
              subtitle={`Frequency of ${windowYears}-year annualized returns across outcome bands`}
              heightClass="h-72"
              provenance={`Based on ${rolling.observationCount.toLocaleString('en-IN')} overlapping rolling windows.`}
            >
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={rolling.histogram} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
                  <CartesianGrid stroke="#e8e0d4" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: '#77766d', fontSize: 11 }}
                    tickLine={false}
                    axisLine={{ stroke: '#e8e0d4' }}
                  />
                  <YAxis
                    tickFormatter={(v: number) => `${v.toFixed(0)}%`}
                    tick={{ fill: '#77766d', fontSize: 11 }}
                    tickLine={false}
                    axisLine={false}
                    width={44}
                  />
                  <Tooltip
                    formatter={(v: unknown) => [
                      typeof v === 'number' ? formatPercent(v, { decimals: 1 }) : String(v ?? ''),
                      'Share of windows',
                    ]}
                    contentStyle={{
                      backgroundColor: '#ffffff',
                      borderColor: '#e8e0d4',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="sharePct" radius={[4, 4, 0, 0]} isAnimationActive={false}>
                    {rolling.histogram.map((b) => (
                      <Cell
                        key={b.label}
                        fill={b.max <= 0 ? '#9e3f3b' : '#193d35'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </ChartContainer>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-xs">
            <div className="rounded-xl border border-border-warm bg-surface p-4">
              <p className="font-semibold text-forest">Best {windowYears}Y Window</p>
              <p className="mt-1 text-lg font-semibold text-ink tabular-nums">
                {formatPercent(rolling.bestWindow.cagrPct, { signed: true })} p.a.
              </p>
              <p className="mt-0.5 text-muted">
                {formatDisplayDate(rolling.bestWindow.startDate)} →{' '}
                {formatDisplayDate(rolling.bestWindow.endDate)}
              </p>
            </div>
            <div className="rounded-xl border border-border-warm bg-surface p-4">
              <p className="font-semibold text-[#9e3f3b]">Worst {windowYears}Y Window</p>
              <p className="mt-1 text-lg font-semibold text-ink tabular-nums">
                {formatPercent(rolling.worstWindow.cagrPct, { signed: true })} p.a.
              </p>
              <p className="mt-0.5 text-muted">
                {formatDisplayDate(rolling.worstWindow.startDate)} →{' '}
                {formatDisplayDate(rolling.worstWindow.endDate)}
              </p>
            </div>
          </div>
        </div>
      )}
    </ResearchToolShell>
  );
}
