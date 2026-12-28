import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Upload } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Button } from '@/components/ui';
import { CHART_PALETTE } from '@/constants/design';
import { PORTFOLIO_INPUT_FIXTURE } from '@/constants/fixtures';
import { formatINR, formatPercent } from '@/utils/currency';

export function PortfolioAnalyticsPreview() {
  const { totalValue, assetMix, categoryMix } = useMemo(() => {
    const total = PORTFOLIO_INPUT_FIXTURE.reduce((sum, row) => sum + row.currentValue, 0);
    const equityVal = PORTFOLIO_INPUT_FIXTURE.filter((r) => r.category !== 'Liquid').reduce(
      (sum, row) => sum + row.currentValue,
      0
    );
    const debtVal = total - equityVal;

    const mix = [
      {
        name: 'Equity Schemes',
        value: equityVal,
        pct: total > 0 ? (equityVal / total) * 100 : 0,
        color: CHART_PALETTE[0],
      },
      {
        name: 'Debt / Liquid',
        value: debtVal,
        pct: total > 0 ? (debtVal / total) * 100 : 0,
        color: CHART_PALETTE[1],
      },
    ];

    const categories = PORTFOLIO_INPUT_FIXTURE.map((row, index) => ({
      name: row.category,
      value: row.currentValue,
      pct: total > 0 ? Number(((row.currentValue / total) * 100).toFixed(1)) : 0,
      color: CHART_PALETTE[index % CHART_PALETTE.length],
    })).sort((a, b) => b.pct - a.pct);

    return { totalValue: total, assetMix: mix, categoryMix: categories };
  }, []);

  return (
    <div className="rounded-2xl border border-border-warm bg-surface p-6 sm:p-8 lg:p-10">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
        {/* Left narrative + CTA */}
        <div className="lg:col-span-5 space-y-4">
          <p className="text-xs font-medium text-gold-ink">
            Portfolio Analytics · Sample Fixture Illustration
          </p>
          <h2 className="text-2xl sm:text-[30px] font-bold leading-tight text-ink">
            See what your portfolio actually holds.
          </h2>
          <p className="text-sm sm:text-[15px] leading-relaxed text-muted-strong">
            Portfolio X-Ray breaks down asset allocation, category tilt, AMC concentration, and historical risk from manual entry or CSV files processed strictly inside your browser memory.
          </p>

          <dl className="grid grid-cols-2 gap-4 border-y border-border-warm py-4 text-xs">
            <div>
              <dt className="text-muted">Sample Value</dt>
              <dd className="mt-1 font-display text-lg font-bold text-forest tabular-nums">
                {formatINR(totalValue)}
              </dd>
            </div>
            <div>
              <dt className="text-muted">Privacy Guarantee</dt>
              <dd className="mt-1 font-semibold text-ink">Zero server storage</dd>
            </div>
          </dl>

          <div className="flex flex-wrap gap-3 pt-1">
            <Link to="/portfolio-xray">
              <Button variant="primary">
                <span>Open Portfolio X-Ray</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </Link>
            <Link to="/portfolio-xray/import">
              <Button variant="secondary">
                <Upload className="h-4 w-4" aria-hidden="true" />
                <span>Import CSV</span>
              </Button>
            </Link>
          </div>
        </div>

        {/* Right visual previews (mathematically derived from sample 3-fund fixture) */}
        <div className="lg:col-span-7 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:border-l lg:border-border-warm lg:pl-8">
          <div className="flex flex-col justify-between rounded-xl border border-border-warm bg-cream-subtle p-4">
            <div>
              <h3 className="text-sm font-semibold text-ink">Asset Allocation</h3>
              <p className="mt-0.5 text-[11px] text-muted">
                Derived from 3-fund sample fixture
              </p>
            </div>

            <div className="my-3 h-40 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={assetMix}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={44}
                    outerRadius={64}
                    paddingAngle={2}
                    stroke="#f7f1e8"
                    strokeWidth={2}
                  >
                    {assetMix.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <RechartsTooltip
                    formatter={(value: unknown) => [formatINR(Number(value)), 'Sample Value']}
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

            <ul className="space-y-1.5 text-xs">
              {assetMix.map((entry) => (
                <li key={entry.name} className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-muted-strong">
                    <span
                      className="h-2.5 w-2.5 rounded-xs shrink-0"
                      style={{ backgroundColor: entry.color }}
                      aria-hidden="true"
                    />
                    {entry.name}
                  </span>
                  <span className="font-semibold text-ink tabular-nums">
                    {formatPercent(entry.pct, { decimals: 1 })}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex flex-col justify-between rounded-xl border border-border-warm bg-cream-subtle p-4">
            <div>
              <h3 className="text-sm font-semibold text-ink">Category Distribution</h3>
              <p className="mt-0.5 text-[11px] text-muted">
                Derived from 3-fund sample fixture
              </p>
            </div>

            <div className="my-3 h-40 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={categoryMix}
                  layout="vertical"
                  margin={{ top: 4, right: 12, left: 4, bottom: 4 }}
                >
                  <CartesianGrid stroke="#e8e0d4" strokeDasharray="3 3" horizontal={false} />
                  <XAxis
                    type="number"
                    domain={[0, 60]}
                    tickFormatter={(v: number) => `${v}%`}
                    tick={{ fill: '#77766d', fontSize: 11 }}
                    axisLine={{ stroke: '#e8e0d4' }}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={80}
                    tick={{ fill: '#26352e', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <RechartsTooltip
                    formatter={(value: unknown) => [`${Number(value).toFixed(1)}%`, 'Weight']}
                    contentStyle={{
                      backgroundColor: '#ffffff',
                      borderColor: '#e8e0d4',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="pct" radius={[0, 4, 4, 0]} barSize={20}>
                    {categoryMix.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            <p className="text-[11px] leading-snug text-muted">
              Sample weights computed from ₹12.18 L fixture inputs.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
