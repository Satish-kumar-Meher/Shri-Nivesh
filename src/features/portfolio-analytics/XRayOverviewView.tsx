import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle } from 'lucide-react';
import { ChartContainer, FinancialMetricCard } from '@/components/ui';
import { CHART_PALETTE } from '@/constants/design';
import { formatCompactINR, formatINR, formatPercent } from '@/utils/currency';
import type {
  ConsolidatedXRayResult,
  PortfolioOverviewMetrics,
} from '@/utils/portfolioXRay';

interface XRayOverviewViewProps {
  overview: PortfolioOverviewMetrics;
  xray: ConsolidatedXRayResult;
}

export function XRayOverviewView({ overview, xray }: XRayOverviewViewProps) {
  const topSchemesChart = overview.schemeWeights.slice(0, 8).map((sw, idx) => ({
    name: sw.scheme.schemeName.length > 26 ? `${sw.scheme.schemeName.slice(0, 24)}…` : sw.scheme.schemeName,
    value: Math.round(sw.scheme.currentValue),
    pct: Number(sw.weightPct.toFixed(1)),
    color: CHART_PALETTE[idx % CHART_PALETTE.length],
  }));

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-gold-ink">Portfolio X-Ray · Executive Snapshot</p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-ink">Portfolio overview</h1>
        <p className="mt-1 text-sm text-muted-strong">
          Summary valuation, returns, asset distribution, and scheme concentration across{' '}
          {overview.schemeCount} scheme(s) and {overview.amcCount} AMC(s).
        </p>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <FinancialMetricCard
          label="Total Portfolio Value"
          value={formatINR(overview.totalValue)}
          subtitle={`${overview.schemeCount} schemes · ${overview.amcCount} AMCs`}
        />
        <FinancialMetricCard
          label="Total Invested"
          value={formatINR(overview.totalInvested)}
          subtitle="Cost basis across portfolio"
        />
        <FinancialMetricCard
          label="Unrealised Profit / Loss"
          value={formatINR(overview.unrealizedGain)}
          subtitle={
            overview.absoluteReturnPct !== null
              ? `${formatPercent(overview.absoluteReturnPct, { signed: true })} absolute`
              : 'Cost basis unavailable'
          }
          tone={overview.unrealizedGain >= 0 ? 'positive' : 'negative'}
        />
        <FinancialMetricCard
          label="Portfolio XIRR"
          value={
            overview.xirrPct !== null
              ? formatPercent(overview.xirrPct, { signed: true })
              : 'Needs dates'
          }
          subtitle={
            overview.xirrSource === 'cashflows'
              ? 'From dated cash flows'
              : overview.xirrSource === 'purchaseDates'
                ? 'From scheme purchase dates'
                : 'Add purchase dates in Import'
          }
          tone={
            overview.xirrPct === null
              ? 'default'
              : overview.xirrPct >= 0
                ? 'positive'
                : 'negative'
          }
        />
      </div>

      {/* Concentration / Date Warnings */}
      {overview.disclosureDateWarnings.length > 0 || xray.concentration.warnings.length > 0 ? (
        <div className="rounded-xl border border-gold/40 bg-gold/10 px-4 py-3 text-xs text-ink space-y-1">
          {[...overview.disclosureDateWarnings, ...xray.concentration.warnings].map((w, idx) => (
            <p key={idx} className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold-ink" aria-hidden="true" />
              <span>{w}</span>
            </p>
          ))}
        </div>
      ) : null}

      {/* Asset Allocation + Scheme Distribution */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <ChartContainer
          title="Asset Allocation"
          subtitle="Portfolio value distribution across asset buckets"
          heightClass="h-64"
          provenance="Computed from scheme-level asset classifications in your local portfolio."
        >
          <div className="grid h-full grid-cols-1 gap-4 sm:grid-cols-2 sm:items-center">
            <div className="h-52 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={overview.assetAllocation}
                    dataKey="amount"
                    nameKey="label"
                    cx="50%"
                    cy="50%"
                    innerRadius={48}
                    outerRadius={72}
                    paddingAngle={2}
                    stroke="#ffffff"
                    strokeWidth={2}
                    isAnimationActive={false}
                  >
                    {overview.assetAllocation.map((entry, idx) => (
                      <Cell key={entry.label} fill={CHART_PALETTE[idx % CHART_PALETTE.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(val: unknown) => [formatINR(Number(val)), 'Value']}
                    contentStyle={{
                      backgroundColor: '#ffffff',
                      borderColor: '#e8e0d4',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <ul className="space-y-2 text-xs">
              {overview.assetAllocation.map((slice, idx) => (
                <li key={slice.label} className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-muted-strong truncate">
                    <span
                      className="h-2.5 w-2.5 rounded-xs shrink-0"
                      style={{ backgroundColor: CHART_PALETTE[idx % CHART_PALETTE.length] }}
                      aria-hidden="true"
                    />
                    <span className="truncate">{slice.label}</span>
                  </span>
                  <span className="shrink-0 text-right tabular-nums">
                    <strong className="text-ink">{formatPercent(slice.pct, { decimals: 1 })}</strong>
                    <span className="ml-1.5 text-muted">{formatCompactINR(slice.amount)}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </ChartContainer>

        <ChartContainer
          title="Investment Distribution by Scheme"
          subtitle="Current rupee value and portfolio share per scheme"
          heightClass="h-64"
          provenance="Derived from current scheme valuations stored locally in browser."
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={topSchemesChart}
              layout="vertical"
              margin={{ top: 4, right: 20, left: 10, bottom: 4 }}
            >
              <CartesianGrid stroke="#e8e0d4" strokeDasharray="3 3" horizontal={false} />
              <XAxis
                type="number"
                tickFormatter={(v: number) => `${v}%`}
                tick={{ fill: '#77766d', fontSize: 11 }}
                axisLine={{ stroke: '#e8e0d4' }}
                tickLine={false}
              />
              <YAxis
                type="category"
                dataKey="name"
                width={130}
                tick={{ fill: '#26352e', fontSize: 10.5 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                formatter={(val: unknown, _name: unknown, item: { payload?: { value?: number } }) => [
                  `${Number(val).toFixed(1)}% (${formatINR(item?.payload?.value ?? 0)})`,
                  'Weight',
                ]}
                contentStyle={{
                  backgroundColor: '#ffffff',
                  borderColor: '#e8e0d4',
                  borderRadius: '8px',
                  fontSize: '12px',
                }}
              />
              <Bar dataKey="pct" radius={[0, 4, 4, 0]} isAnimationActive={false}>
                {topSchemesChart.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartContainer>
      </div>

      {/* Scheme-Level Concentration Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <FinancialMetricCard
          label="Top Scheme Share"
          value={xray.concentration.topScheme ? formatPercent(xray.concentration.topScheme.pct, { decimals: 1 }) : 'N/A'}
          subtitle={xray.concentration.topScheme?.name ?? '—'}
        />
        <FinancialMetricCard
          label="Scheme Concentration (HHI)"
          value={overview.schemeCount > 0 ? String(Math.round(xray.concentration.schemeHhi)) : 'N/A'}
          subtitle={`${xray.concentration.schemeRiskLevel} concentration across ${overview.schemeCount} scheme(s)`}
        />
        <FinancialMetricCard
          label="Top AMC Share"
          value={xray.concentration.topAmc ? formatPercent(xray.concentration.topAmc.pct, { decimals: 1 }) : 'N/A'}
          subtitle={xray.concentration.topAmc?.label ?? '—'}
        />
      </div>
    </div>
  );
}
