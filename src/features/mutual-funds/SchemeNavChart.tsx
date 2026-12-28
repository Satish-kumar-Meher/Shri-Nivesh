import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ChartContainer } from '@/components/ui/ChartContainer';
import {
  calculateAbsoluteReturn,
  calculateCagr,
  diffDaysIso,
  filterPointsByRange,
  type NavDataPoint,
} from '@/utils/mfReturns';
import { formatNav, formatPercent } from '@/utils/currency';
import { formatDisplayDate } from '@/utils/date';
import { cn } from '@/utils/cn';

type NavRange = '1M' | '3M' | '6M' | 'YTD' | '1Y' | '3Y' | '5Y' | '10Y' | 'ALL';

const RANGE_OPTIONS: NavRange[] = ['1M', '3M', '6M', 'YTD', '1Y', '3Y', '5Y', '10Y', 'ALL'];

/**
 * Downsamples long daily NAV series to at most ~maxPoints while always keeping
 * the first point, last point, and local extrema inside each bucket so chart
 * peaks/troughs remain faithful and hover remains smooth.
 */
function downsampleNavSeries(points: NavDataPoint[], maxPoints = 360): NavDataPoint[] {
  if (points.length <= maxPoints) return points;
  const sampled: NavDataPoint[] = [points[0]];
  const innerCount = points.length - 2;
  const bucketCount = Math.floor((maxPoints - 2) / 2);
  const bucketSize = innerCount / bucketCount;

  for (let b = 0; b < bucketCount; b += 1) {
    const start = 1 + Math.floor(b * bucketSize);
    const end = Math.min(points.length - 1, 1 + Math.floor((b + 1) * bucketSize));
    if (start >= end) continue;

    let minPt = points[start];
    let maxPt = points[start];
    for (let i = start + 1; i < end; i += 1) {
      if (points[i].nav < minPt.nav) minPt = points[i];
      if (points[i].nav > maxPt.nav) maxPt = points[i];
    }

    if (minPt.date === maxPt.date) {
      sampled.push(minPt);
    } else if (minPt.date < maxPt.date) {
      sampled.push(minPt, maxPt);
    } else {
      sampled.push(maxPt, minPt);
    }
  }

  sampled.push(points[points.length - 1]);
  return sampled;
}

interface SchemeNavChartProps {
  points: NavDataPoint[];
  schemeName: string;
  source: string;
}

export function SchemeNavChart({ points, schemeName, source }: SchemeNavChartProps) {
  const [range, setRange] = useState<NavRange>(() => {
    if (points.length < 2) return 'ALL';
    const spanDays = diffDaysIso(points[0].date, points[points.length - 1].date);
    if (spanDays >= 1825) return '5Y';
    if (spanDays >= 365) return '1Y';
    return 'ALL';
  });

  const filtered = useMemo(() => filterPointsByRange(points, range), [points, range]);
  const chartData = useMemo(() => downsampleNavSeries(filtered, 360), [filtered]);

  const stats = useMemo(() => {
    if (filtered.length < 2) {
      return { absPct: null, cagrPct: null, minNav: 0, maxNav: 0, startDate: null, endDate: null };
    }
    const first = filtered[0];
    const last = filtered[filtered.length - 1];
    const days = diffDaysIso(first.date, last.date);
    let minNav = filtered[0].nav;
    let maxNav = filtered[0].nav;
    for (const p of filtered) {
      if (p.nav < minNav) minNav = p.nav;
      if (p.nav > maxNav) maxNav = p.nav;
    }
    return {
      absPct: calculateAbsoluteReturn(first.nav, last.nav),
      cagrPct: days >= 360 ? calculateCagr(first.nav, last.nav, first.date, last.date) : null,
      minNav,
      maxNav,
      startDate: first.date,
      endDate: last.date,
    };
  }, [filtered]);

  const isPositive = (stats.absPct ?? 0) >= 0;
  const strokeColor = isPositive ? '#193d35' : '#9e3f3b';

  const rangeControls = (
    <div
      className="flex flex-wrap items-center gap-1 rounded-lg border border-border-warm bg-cream-subtle p-1"
      role="group"
      aria-label="NAV chart time range"
    >
      {RANGE_OPTIONS.map((opt) => (
        <button
          key={opt}
          type="button"
          onClick={() => setRange(opt)}
          aria-pressed={range === opt}
          className={cn(
            'rounded-md px-2 py-1 text-[11px] font-semibold transition-colors',
            range === opt
              ? 'bg-forest text-surface'
              : 'text-muted-strong hover:bg-cream hover:text-ink'
          )}
        >
          {opt}
        </button>
      ))}
    </div>
  );

  if (points.length < 2) {
    return (
      <ChartContainer
        title="Historical NAV Performance"
        subtitle={schemeName}
        provenance={`Source: ${source}`}
      >
        <div className="flex h-full items-center justify-center rounded-lg border border-dashed border-border-warm bg-cream-subtle px-4 text-center text-sm text-muted">
          Insufficient historical NAV points available yet to render a chart for this scheme.
        </div>
      </ChartContainer>
    );
  }

  return (
    <ChartContainer
      title="Historical NAV Performance"
      subtitle={
        stats.startDate && stats.endDate
          ? `${formatDisplayDate(stats.startDate)} to ${formatDisplayDate(stats.endDate)} · ${filtered.length.toLocaleString('en-IN')} trading observations`
          : schemeName
      }
      action={rangeControls}
      heightClass="h-72 sm:h-80"
      provenance={`Source: ${source}. Daily NAV curve reflects growth in unit price only and does not adjust for IDCW payouts if viewing an IDCW plan.`}
    >
      <div className="flex h-full flex-col gap-3">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="text-muted">Period change:</span>
            <span
              className={cn(
                'font-semibold tabular-nums',
                stats.absPct === null
                  ? 'text-muted'
                  : stats.absPct >= 0
                    ? 'text-forest'
                    : 'text-[#9e3f3b]'
              )}
            >
              {formatPercent(stats.absPct, { signed: true })}
            </span>
          </div>
          {stats.cagrPct !== null ? (
            <div className="flex items-center gap-1.5">
              <span className="text-muted">Annualized (CAGR):</span>
              <span
                className={cn(
                  'font-semibold tabular-nums',
                  stats.cagrPct >= 0 ? 'text-forest' : 'text-[#9e3f3b]'
                )}
              >
                {formatPercent(stats.cagrPct, { signed: true })}
              </span>
            </div>
          ) : null}
          <div className="flex items-center gap-1.5">
            <span className="text-muted">Range:</span>
            <span className="font-medium text-ink tabular-nums">
              {formatNav(stats.minNav)} – {formatNav(stats.maxNav)}
            </span>
          </div>
        </div>

        <div className="min-h-0 flex-1 w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
              <defs>
                <linearGradient id="navAreaFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={strokeColor} stopOpacity={0.14} />
                  <stop offset="95%" stopColor={strokeColor} stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="#e8e0d4" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="date"
                tickFormatter={(val: string) => {
                  const spanDays =
                    stats.startDate && stats.endDate
                      ? diffDaysIso(stats.startDate, stats.endDate)
                      : 365;
                  if (spanDays > 2200) return val.slice(0, 4);
                  const d = formatDisplayDate(val);
                  if (d === 'N/A') return val;
                  // "11 Dec 2026" -> "Dec '26" for crisp non-repeating multi-year ticks
                  const parts = d.split(' ');
                  if (parts.length === 3 && spanDays > 300) {
                    return `${parts[1]} '${parts[2].slice(2)}`;
                  }
                  return `${parts[0]} ${parts[1]}`;
                }}
                tick={{ fill: '#77766d', fontSize: 11 }}
                tickLine={false}
                axisLine={{ stroke: '#e8e0d4' }}
                minTickGap={58}
              />
              <YAxis
                domain={['auto', 'auto']}
                tickFormatter={(val: number) => `₹${val.toFixed(0)}`}
                tick={{ fill: '#77766d', fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                width={58}
              />
              <Tooltip
                labelFormatter={(label: unknown) =>
                  typeof label === 'string' ? formatDisplayDate(label) : String(label ?? '')
                }
                formatter={(value: unknown) => [
                  typeof value === 'number' ? formatNav(value) : String(value ?? ''),
                  'NAV',
                ]}
                contentStyle={{
                  backgroundColor: '#ffffff',
                  borderColor: '#e8e0d4',
                  borderRadius: '8px',
                  fontSize: '12px',
                  color: '#26352e',
                }}
              />
              <Area
                type="monotone"
                dataKey="nav"
                name="NAV"
                stroke={strokeColor}
                strokeWidth={2}
                fill="url(#navAreaFill)"
                isAnimationActive={false}
                activeDot={{ r: 4, fill: strokeColor, stroke: '#ffffff', strokeWidth: 2 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </ChartContainer>
  );
}
