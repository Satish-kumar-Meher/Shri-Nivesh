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
import { ChartContainer, EmptyState } from '@/components/ui';
import { TableSkeleton } from '@/components/ui/Skeleton';
import { RESEARCH_SERIES_COLORS } from '@/features/research/useSchemeDetailsBatch';
import { buildComparisonAnalysis } from '@/utils/researchMath';
import { formatPercent } from '@/utils/currency';
import { formatDisplayDate } from '@/utils/date';
import type { NavDataPoint } from '@/utils/mfReturns';
import type { PortfolioRiskAnalytics, PortfolioSchemeEntry } from '@/utils/portfolioXRay';

interface XRayCompareViewProps {
  schemes: PortfolioSchemeEntry[];
  navSeriesByCode: Record<string, NavDataPoint[]>;
  risk: PortfolioRiskAnalytics | null;
  isLoading: boolean;
}

export function XRayCompareView({
  schemes,
  navSeriesByCode,
  risk,
  isLoading,
}: XRayCompareViewProps) {
  if (isLoading) {
    return (
      <div className="space-y-6">
        <div>
          <p className="text-xs font-medium text-gold-ink">Portfolio X-Ray · Constituent Comparison</p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-ink">Compare portfolio schemes</h1>
        </div>
        <TableSkeleton rows={5} />
      </div>
    );
  }

  const valid = schemes
    .filter((s) => (navSeriesByCode[s.schemeCode]?.length ?? 0) >= 20)
    .slice(0, 4)
    .map((s) => ({
      schemeCode: s.schemeCode,
      label: s.schemeName.replace(/\s*-\s*(Direct|Regular)\s*Plan.*/i, ''),
      points: navSeriesByCode[s.schemeCode],
    }));

  const comparison = valid.length >= 2 ? buildComparisonAnalysis(valid, 10000) : null;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-gold-ink">Portfolio X-Ray · Constituent Comparison</p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-ink">Compare portfolio schemes</h1>
        <p className="mt-1 text-sm text-muted-strong">
          Rebased historical performance of up to 4 portfolio schemes over their shared overlapping NAV history.
        </p>
      </div>

      {comparison ? (
        <ChartContainer
          title="Growth of ₹10,000 Across Constituent Schemes"
          subtitle={`Common window: ${formatDisplayDate(comparison.commonStartDate)} – ${formatDisplayDate(comparison.commonEndDate)}`}
          heightClass="h-80"
          provenance="Live AMFI / MFapi historical NAV series."
        >
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={comparison.chartSeries} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
              <CartesianGrid stroke="#e8e0d4" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="date"
                tickFormatter={(v: string) => formatDisplayDate(v).replace(/^\d+\s+/, '')}
                tick={{ fill: '#77766d', fontSize: 10.5 }}
                axisLine={{ stroke: '#e8e0d4' }}
                tickLine={false}
                minTickGap={52}
              />
              <YAxis tick={{ fill: '#77766d', fontSize: 10.5 }} axisLine={false} tickLine={false} width={58} />
              <Tooltip
                labelFormatter={(l: unknown) => formatDisplayDate(String(l ?? ''))}
                contentStyle={{ backgroundColor: '#ffffff', borderColor: '#e8e0d4', borderRadius: '8px', fontSize: '12px' }}
              />
              <Legend wrapperStyle={{ fontSize: '11.5px' }} />
              {comparison.summaries.map((s, idx) => (
                <Line
                  key={s.schemeCode}
                  type="monotone"
                  dataKey={s.schemeCode}
                  name={s.label}
                  stroke={RESEARCH_SERIES_COLORS[idx % RESEARCH_SERIES_COLORS.length]}
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </ChartContainer>
      ) : (
        <EmptyState
          title="Need at least two schemes with verified AMFI NAV history"
          description="Add two or more schemes with AMFI codes in Import / Edit to compare their overlapping performance side by side."
        />
      )}

      {risk ? (
        <div className="rounded-xl border border-border-warm bg-surface overflow-hidden">
          <div className="border-b border-border-warm px-5 py-4">
            <h2 className="text-base font-semibold text-ink">Scheme Contribution &amp; Risk Profile</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="border-b border-border-warm bg-cream-subtle text-muted-strong font-semibold">
                <tr>
                  <th className="px-5 py-2.5">Scheme</th>
                  <th className="px-3 py-2.5 text-right">Portfolio Wt.</th>
                  <th className="px-3 py-2.5 text-right">Window CAGR</th>
                  <th className="px-3 py-2.5 text-right">Volatility</th>
                  <th className="px-5 py-2.5 text-right">Max Drawdown</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-warm">
                {risk.schemeContributions.map((sc) => (
                  <tr key={sc.schemeCode}>
                    <td className="px-5 py-2.5 font-medium text-ink">{sc.label}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{formatPercent(sc.weightPct, { decimals: 1 })}</td>
                    <td className="px-3 py-2.5 text-right font-semibold text-forest tabular-nums">
                      {sc.cagrPct !== null ? formatPercent(sc.cagrPct, { signed: true }) : '—'}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums">
                      {sc.volatilityPct !== null ? formatPercent(sc.volatilityPct) : '—'}
                    </td>
                    <td className="px-5 py-2.5 text-right text-[#a63a2b] tabular-nums">
                      {sc.maxDrawdownPct !== null ? formatPercent(sc.maxDrawdownPct) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </div>
  );
}
