import { useMemo } from 'react';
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
import { FinancialMetricCard } from '@/components/ui/FinancialMetricCard';
import { calculateNavRiskMetrics, type NavDataPoint } from '@/utils/mfReturns';
import { formatPercent } from '@/utils/currency';
import { formatDisplayDate } from '@/utils/date';

interface SchemeRiskTabProps {
  points: NavDataPoint[];
  source: string;
}

export function SchemeRiskTab({ points, source }: SchemeRiskTabProps) {
  const metrics = useMemo(() => calculateNavRiskMetrics(points), [points]);

  const sampledDrawdown = useMemo(() => {
    const series = metrics.drawdownSeries;
    if (series.length <= 320) return series;
    const step = Math.floor(series.length / 320);
    const out = [series[0]];
    for (let i = 1; i < series.length - 1; i += 1) {
      if (i % step === 0 || series[i].date === metrics.maxDrawdownTroughDate || series[i].date === metrics.maxDrawdownPeakDate) {
        out.push(series[i]);
      }
    }
    out.push(series[series.length - 1]);
    return out;
  }, [metrics]);

  if (points.length < 2) {
    return (
      <div className="rounded-xl border border-border-warm bg-surface p-6 text-sm text-muted-strong">
        Insufficient historical NAV data is available to compute volatility or drawdown metrics.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <FinancialMetricCard
          label="Annualized Volatility"
          value={
            metrics.annualizedVolatilityPct !== null
              ? formatPercent(metrics.annualizedVolatilityPct)
              : 'N/A'
          }
          subtitle="Std dev of daily returns × √252"
        />
        <FinancialMetricCard
          label="Maximum Drawdown"
          value={
            metrics.maxDrawdownPct !== null
              ? formatPercent(metrics.maxDrawdownPct)
              : 'N/A'
          }
          subtitle={
            metrics.maxDrawdownPeakDate && metrics.maxDrawdownTroughDate
              ? `${formatDisplayDate(metrics.maxDrawdownPeakDate)} → ${formatDisplayDate(metrics.maxDrawdownTroughDate)}`
              : 'No decline recorded'
          }
          tone={(metrics.maxDrawdownPct ?? 0) < -15 ? 'negative' : 'default'}
        />
        <FinancialMetricCard
          label="Peak Recovery Date"
          value={
            metrics.maxDrawdownPct === 0
              ? 'At peak'
              : metrics.recoveredDate
                ? formatDisplayDate(metrics.recoveredDate)
                : 'Not yet recovered'
          }
          subtitle="First date NAV regained prior peak"
        />
        <FinancialMetricCard
          label="Benchmark Ratios"
          value="Not available"
          subtitle="Alpha / Beta require verified TRI feed"
        />
      </div>

      <ChartContainer
        title="Historical Peak-to-Trough Drawdown"
        subtitle="Percentage decline from the highest prior daily NAV recorded since inception"
        heightClass="h-64 sm:h-72"
        provenance={`Derived locally from ${metrics.observationDays.toLocaleString('en-IN')} daily NAV observations (${source}).`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={sampledDrawdown} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
            <defs>
              <linearGradient id="drawdownFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#9e3f3b" stopOpacity={0.22} />
                <stop offset="95%" stopColor="#9e3f3b" stopOpacity={0.03} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="#e8e0d4" strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="date"
              tickFormatter={(val: string) => val.slice(0, 4)}
              tick={{ fill: '#77766d', fontSize: 11 }}
              tickLine={false}
              axisLine={{ stroke: '#e8e0d4' }}
              minTickGap={42}
            />
            <YAxis
              domain={['auto', 0]}
              tickFormatter={(val: number) => `${val.toFixed(0)}%`}
              tick={{ fill: '#77766d', fontSize: 11 }}
              tickLine={false}
              axisLine={false}
              width={50}
            />
            <Tooltip
              labelFormatter={(label: unknown) =>
                typeof label === 'string' ? formatDisplayDate(label) : String(label ?? '')
              }
              formatter={(value: unknown) => [
                typeof value === 'number' ? formatPercent(value) : String(value ?? ''),
                'Drawdown',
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
              dataKey="drawdownPct"
              name="Drawdown"
              stroke="#9e3f3b"
              strokeWidth={1.75}
              fill="url(#drawdownFill)"
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </ChartContainer>

      <div className="rounded-xl border border-border-warm bg-cream-subtle p-4 sm:p-5 text-xs leading-relaxed text-muted-strong space-y-1.5">
        <p className="font-semibold text-ink">Methodology &amp; Data Scope Note</p>
        <p>
          Volatility and drawdown are calculated directly from official ascending daily NAV history using sample standard deviation annualized by √252 trading days. Official SEBI Riskometer labels, benchmark-relative ratios (Alpha, Beta, Tracking Error, R²), and Sharpe/Sortino peer comparisons are not provided by AMFI NAVAll.txt or MFapi.in and are intentionally omitted rather than estimated.
        </p>
      </div>
    </div>
  );
}
