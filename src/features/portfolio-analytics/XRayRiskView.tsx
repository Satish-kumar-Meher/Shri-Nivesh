import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ChartContainer, EmptyState, FinancialMetricCard, Input } from '@/components/ui';
import { TableSkeleton } from '@/components/ui/Skeleton';
import { usePortfolioStore } from '@/store/usePortfolioStore';
import { formatPercent } from '@/utils/currency';
import { formatDisplayDate } from '@/utils/date';
import type { PortfolioRiskAnalytics } from '@/utils/portfolioXRay';

interface XRayRiskViewProps {
  risk: PortfolioRiskAnalytics | null;
  isLoading: boolean;
}

function shortLabel(name: string): string {
  const cleaned = name
    .replace(/\s*-\s*(Direct|Regular)\s*Plan.*/i, '')
    .replace(/\s*Fund\s*$/i, '')
    .replace(/\s*Option\s*$/i, '')
    .trim();
  return cleaned.length > 26 ? `${cleaned.slice(0, 25).trim()}…` : cleaned;
}

function corrColor(val: number | null): { bg: string; color: string } {
  if (val === null) return { bg: '#faf7f2', color: '#77766d' };
  if (val >= 0.85) return { bg: '#193d35', color: '#ffffff' };
  if (val >= 0.65) return { bg: '#386b60', color: '#ffffff' };
  if (val >= 0.4) return { bg: '#b8d1cb', color: '#26352e' };
  if (val >= 0) return { bg: '#edf4f2', color: '#26352e' };
  return { bg: '#f5deda', color: '#7c2d23' };
}

export function XRayRiskView({ risk, isLoading }: XRayRiskViewProps) {
  const riskFreeRatePct = usePortfolioStore((s) => s.riskFreeRatePct);
  const setRiskFreeRatePct = usePortfolioStore((s) => s.setRiskFreeRatePct);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div>
          <p className="text-xs font-medium text-gold-ink">Portfolio X-Ray · Historical Risk</p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-ink">Risk &amp; return analytics</h1>
        </div>
        <TableSkeleton rows={6} />
      </div>
    );
  }

  if (!risk) {
    return (
      <div className="space-y-6">
        <div>
          <p className="text-xs font-medium text-gold-ink">Portfolio X-Ray · Historical Risk</p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-ink">Risk &amp; return analytics</h1>
        </div>
        <EmptyState
          title="Insufficient verified AMFI NAV history"
          description="Ensure your schemes carry valid AMFI scheme codes with at least 20 overlapping daily NAV records to compute portfolio volatility, drawdown, Sharpe ratio, and correlation."
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-gold-ink">Portfolio X-Ray · Historical Risk</p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-ink">Risk &amp; return analytics</h1>
          <p className="mt-1 text-sm text-muted-strong">
            NAV-weighted historical metrics over the shared window{' '}
            <strong>{formatDisplayDate(risk.commonStartDate)} – {formatDisplayDate(risk.commonEndDate)}</strong> ({risk.observationDays} trading days).
          </p>
        </div>
        <div className="w-44">
          <Input
            label="Risk-free rate (% p.a.)"
            type="number"
            step="0.25"
            min={0}
            max={15}
            value={riskFreeRatePct}
            onChange={(e) => setRiskFreeRatePct(Number.parseFloat(e.target.value) || 0)}
          />
        </div>
      </div>

      {/* Key Risk KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <FinancialMetricCard
          label="Annualized Volatility"
          value={risk.annualizedVolatilityPct !== null ? formatPercent(risk.annualizedVolatilityPct) : 'N/A'}
          subtitle={`Daily σ ${risk.dailyStdDevPct?.toFixed(2) ?? '—'}%`}
        />
        <FinancialMetricCard
          label="Maximum Drawdown"
          value={risk.maxDrawdownPct !== null ? formatPercent(risk.maxDrawdownPct) : 'N/A'}
          subtitle={
            risk.maxDrawdownPeakDate && risk.maxDrawdownTroughDate
              ? `${formatDisplayDate(risk.maxDrawdownPeakDate)} → ${formatDisplayDate(risk.maxDrawdownTroughDate)}`
              : '—'
          }
          tone="negative"
        />
        <FinancialMetricCard
          label="Sharpe Ratio"
          value={risk.sharpeRatio !== null ? risk.sharpeRatio.toFixed(2) : 'N/A'}
          subtitle={`Using Rf = ${risk.riskFreeRatePct.toFixed(2)}% p.a.`}
        />
        <FinancialMetricCard
          label="Portfolio Return (Window)"
          value={risk.annualizedReturnPct !== null ? formatPercent(risk.annualizedReturnPct, { signed: true }) : 'N/A'}
          subtitle="Buy-and-hold weighted index"
          tone={(risk.annualizedReturnPct ?? 0) >= 0 ? 'positive' : 'negative'}
        />
      </div>

      {/* Portfolio Growth Index & Underwater Drawdown */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <ChartContainer
          title="NAV-Weighted Portfolio Index (Base = 100)"
          subtitle="Simulated constant current-weight basket across overlapping AMFI history"
          heightClass="h-64"
          provenance="Computed from live AMFI/MFapi daily NAV series."
        >
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={risk.series} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
              <CartesianGrid stroke="#e8e0d4" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="date"
                tickFormatter={(v: string) => formatDisplayDate(v).replace(/^\d+\s+/, '')}
                tick={{ fill: '#77766d', fontSize: 10.5 }}
                axisLine={{ stroke: '#e8e0d4' }}
                tickLine={false}
                minTickGap={52}
              />
              <YAxis tick={{ fill: '#77766d', fontSize: 10.5 }} axisLine={false} tickLine={false} width={45} />
              <Tooltip
                labelFormatter={(l: unknown) => formatDisplayDate(String(l ?? ''))}
                formatter={(v: unknown) => [Number(v).toFixed(2), 'Portfolio Index']}
                contentStyle={{ backgroundColor: '#ffffff', borderColor: '#e8e0d4', borderRadius: '8px', fontSize: '12px' }}
              />
              <Area
                type="monotone"
                dataKey="portfolioIndex"
                stroke="#193d35"
                strokeWidth={2}
                fill="#193d35"
                fillOpacity={0.12}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </ChartContainer>

        <ChartContainer
          title="Portfolio Drawdown Profile (%)"
          subtitle="Decline below prior running peak value"
          heightClass="h-64"
          provenance="Computed from daily portfolio index highs."
        >
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={risk.series} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
              <CartesianGrid stroke="#e8e0d4" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="date"
                tickFormatter={(v: string) => formatDisplayDate(v).replace(/^\d+\s+/, '')}
                tick={{ fill: '#77766d', fontSize: 10.5 }}
                axisLine={{ stroke: '#e8e0d4' }}
                tickLine={false}
                minTickGap={52}
              />
              <YAxis
                tickFormatter={(v: number) => `${v}%`}
                tick={{ fill: '#77766d', fontSize: 10.5 }}
                axisLine={false}
                tickLine={false}
                width={45}
              />
              <Tooltip
                labelFormatter={(l: unknown) => formatDisplayDate(String(l ?? ''))}
                formatter={(v: unknown) => [formatPercent(Number(v)), 'Drawdown']}
                contentStyle={{ backgroundColor: '#ffffff', borderColor: '#e8e0d4', borderRadius: '8px', fontSize: '12px' }}
              />
              <Area
                type="monotone"
                dataKey="drawdownPct"
                stroke="#a63a2b"
                strokeWidth={1.75}
                fill="#a63a2b"
                fillOpacity={0.14}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </ChartContainer>
      </div>

      {/* Rolling Returns Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[
          { label: '1-Year Rolling CAGR', res: risk.rolling1Y },
          { label: '3-Year Rolling CAGR', res: risk.rolling3Y },
          { label: '5-Year Rolling CAGR', res: risk.rolling5Y },
        ].map(({ label, res }) => (
          <FinancialMetricCard
            key={label}
            label={label}
            value={res ? formatPercent(res.meanPct, { signed: true }) : 'Insufficient history'}
            subtitle={
              res
                ? `Min ${res.minPct.toFixed(1)}% · Max ${res.maxPct.toFixed(1)}% · ${res.positivePct.toFixed(0)}% positive`
                : 'Common window shorter than rolling horizon'
            }
          />
        ))}
      </div>

      {/* Correlation Matrix */}
      {risk.correlation.codes.length >= 2 ? (
        <div className="rounded-xl border border-border-warm bg-surface overflow-hidden">
          <div className="border-b border-border-warm px-5 py-4">
            <h2 className="text-base font-semibold text-ink">Daily Return Correlation Matrix</h2>
            <p className="text-xs text-muted">
              Pearson correlation between −1.0 (opposite moves) and +1.0 (identical moves). Lower correlation improves diversification.
            </p>
          </div>
          <div className="overflow-x-auto p-4">
            <table className="w-full border-separate border-spacing-1 text-xs">
              <thead>
                <tr>
                  <th className="p-2 text-left text-muted font-medium">Scheme</th>
                  {risk.correlation.codes.map((c) => (
                    <th key={c} className="p-2 text-center font-semibold text-ink max-w-[140px]">
                      {shortLabel(risk.correlation.labels[c])}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {risk.correlation.codes.map((rowC) => (
                  <tr key={rowC}>
                    <td className="p-2 font-medium text-ink whitespace-nowrap">
                      {shortLabel(risk.correlation.labels[rowC])}
                    </td>
                    {risk.correlation.codes.map((colC) => {
                      const val = risk.correlation.values[rowC]?.[colC] ?? null;
                      const style = corrColor(val);
                      return (
                        <td
                          key={`${rowC}-${colC}`}
                          className="rounded-md p-3 text-center font-semibold tabular-nums"
                          style={{ backgroundColor: style.bg, color: style.color }}
                        >
                          {val !== null ? val.toFixed(2) : '—'}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {/* Limitations */}
      <div className="rounded-xl border border-border-warm bg-cream-subtle p-4 text-xs text-muted-strong space-y-1.5">
        <p className="font-semibold text-ink">Measurement periods &amp; analytical limitations</p>
        <ul className="list-disc pl-4 space-y-1">
          {risk.limitations.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
