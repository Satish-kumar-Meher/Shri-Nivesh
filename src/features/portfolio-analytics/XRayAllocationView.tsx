import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import { ChartContainer } from '@/components/ui';
import { CHART_PALETTE } from '@/constants/design';
import { formatINR, formatPercent } from '@/utils/currency';
import type {
  ConsolidatedXRayResult,
  PortfolioOverviewMetrics,
} from '@/utils/portfolioXRay';

interface XRayAllocationViewProps {
  overview: PortfolioOverviewMetrics;
  xray: ConsolidatedXRayResult;
}

export function XRayAllocationView({ overview, xray }: XRayAllocationViewProps) {
  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-gold-ink">Portfolio X-Ray · Allocation</p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-ink">Asset &amp; category allocation</h1>
        <p className="mt-1 text-sm text-muted-strong">
          Scheme-level distribution across asset classes, SEBI categories, and fund houses (AMCs).
        </p>
      </div>

      {/* Asset Allocation Donut + Table */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <ChartContainer
          title="Asset Allocation Donut"
          subtitle="Equity, Debt, Hybrid, Other, Cash, and Unclassified"
          heightClass="h-64"
          provenance="Based on scheme-level asset class assignment (editable in Import / Edit)."
        >
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={overview.assetAllocation}
                dataKey="amount"
                nameKey="label"
                cx="50%"
                cy="50%"
                innerRadius={56}
                outerRadius={84}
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
                formatter={(val: unknown) => [formatINR(Number(val)), 'Amount']}
                contentStyle={{ backgroundColor: '#ffffff', borderColor: '#e8e0d4', borderRadius: '8px', fontSize: '12px' }}
              />
            </PieChart>
          </ResponsiveContainer>
        </ChartContainer>

        <div className="rounded-xl border border-border-warm bg-surface overflow-hidden">
          <div className="border-b border-border-warm px-5 py-4">
            <h2 className="text-base font-semibold text-ink">Asset Class Breakdown Table</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="border-b border-border-warm bg-cream-subtle text-muted-strong font-semibold">
                <tr>
                  <th className="px-5 py-2.5">Asset Class</th>
                  <th className="px-3 py-2.5 text-center">Schemes</th>
                  <th className="px-3 py-2.5 text-right">Amount (₹)</th>
                  <th className="px-5 py-2.5 text-right">Weight %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-warm">
                {overview.assetAllocation.map((row) => (
                  <tr key={row.label} className="hover:bg-cream-subtle/50">
                    <td className="px-5 py-3 font-medium text-ink">{row.label}</td>
                    <td className="px-3 py-3 text-center tabular-nums">{row.count}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{formatINR(row.amount)}</td>
                    <td className="px-5 py-3 text-right font-semibold text-forest tabular-nums">
                      {formatPercent(row.pct, { decimals: 1 })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Scheme-Level Category & AMC Concentration */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-xl border border-border-warm bg-surface overflow-hidden">
          <div className="border-b border-border-warm px-5 py-4">
            <h2 className="text-base font-semibold text-ink">Scheme Category Mix</h2>
            <p className="text-xs text-muted">
              Allocation grouped by SEBI mutual fund scheme category.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="border-b border-border-warm bg-cream-subtle text-muted-strong font-semibold">
                <tr>
                  <th className="px-5 py-2.5">Category</th>
                  <th className="px-3 py-2.5 text-center">Schemes</th>
                  <th className="px-3 py-2.5 text-right">Amount</th>
                  <th className="px-5 py-2.5 text-right">Weight</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-warm">
                {overview.allCategories.map((c) => (
                  <tr key={c.label}>
                    <td className="px-5 py-2.5 font-medium text-ink">{c.label}</td>
                    <td className="px-3 py-2.5 text-center tabular-nums">{c.count}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{formatINR(c.amount)}</td>
                    <td className="px-5 py-2.5 text-right font-semibold text-forest tabular-nums">
                      {formatPercent(c.pct, { decimals: 1 })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-xl border border-border-warm bg-surface overflow-hidden">
          <div className="border-b border-border-warm px-5 py-4">
            <h2 className="text-base font-semibold text-ink">AMC Exposure &amp; Concentration</h2>
            <p className="text-xs text-muted">
              Scheme-level HHI: <strong className="text-ink">{Math.round(xray.concentration.schemeHhi)}</strong> ({xray.concentration.schemeRiskLevel})
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="border-b border-border-warm bg-cream-subtle text-muted-strong font-semibold">
                <tr>
                  <th className="px-5 py-2.5">Fund House (AMC)</th>
                  <th className="px-3 py-2.5 text-center">Schemes</th>
                  <th className="px-3 py-2.5 text-right">Value</th>
                  <th className="px-5 py-2.5 text-right">Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-warm">
                {overview.amcAllocation.map((a) => (
                  <tr key={a.label}>
                    <td className="px-5 py-2.5 font-medium text-ink">{a.label}</td>
                    <td className="px-3 py-2.5 text-center tabular-nums">{a.count}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{formatINR(a.amount)}</td>
                    <td className="px-5 py-2.5 text-right font-semibold text-forest tabular-nums">
                      {formatPercent(a.pct, { decimals: 1 })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
