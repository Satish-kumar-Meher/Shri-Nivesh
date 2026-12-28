import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BarChart3, PieChart as PieChartIcon, ShieldCheck } from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip as RechartsTooltip } from 'recharts';
import { CHART_PALETTE } from '@/constants/design';
import { PORTFOLIO_INPUT_FIXTURE, SCHEME_DIRECTORY_FIXTURES } from '@/constants/fixtures';
import { formatINR, formatPercent } from '@/utils/currency';

export function HeroDashboardPreview() {
  const summary = useMemo(() => {
    const invested = PORTFOLIO_INPUT_FIXTURE.reduce((acc, row) => acc + row.investedAmount, 0);
    const current = PORTFOLIO_INPUT_FIXTURE.reduce((acc, row) => acc + row.currentValue, 0);
    const gain = current - invested;
    const gainPct = invested > 0 ? (gain / invested) * 100 : 0;

    const equityValue = PORTFOLIO_INPUT_FIXTURE.filter((r) => r.category !== 'Liquid').reduce(
      (acc, r) => acc + r.currentValue,
      0
    );
    const debtValue = current - equityValue;

    return {
      invested,
      current,
      gain,
      gainPct,
      segments: [
        {
          name: 'Equity',
          value: equityValue,
          pct: current > 0 ? (equityValue / current) * 100 : 0,
          color: CHART_PALETTE[0],
        },
        {
          name: 'Debt / Liquid',
          value: debtValue,
          pct: current > 0 ? (debtValue / current) * 100 : 0,
          color: CHART_PALETTE[1],
        },
      ],
    };
  }, []);

  const topSchemes = SCHEME_DIRECTORY_FIXTURES.filter((s) =>
    ['122639', '125497'].includes(s.schemeCode)
  );

  return (
    <div className="flex h-full flex-col justify-between rounded-2xl border border-border-warm bg-surface p-5 sm:p-6">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-medium text-gold-ink">
              Sample Workspace Snapshot
            </p>
            <h2 className="mt-0.5 text-base font-semibold text-ink">
              Portfolio &amp; Research Overview
            </h2>
          </div>
          <Link
            to="/portfolio-xray"
            className="inline-flex items-center gap-1 text-xs font-medium text-forest hover:underline whitespace-nowrap shrink-0"
          >
            <span>X-Ray</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        {/* Top numeric summary from explicit sample fixture */}
        <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-border-warm bg-cream-subtle p-3.5">
          <div>
            <p className="text-[11px] text-muted">Sample Portfolio Value</p>
            <p className="mt-0.5 font-display text-lg font-bold text-forest tabular-nums">
              {formatINR(summary.current)}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-muted">Unrealised Gain</p>
            <p className="mt-0.5 font-display text-lg font-bold text-positive tabular-nums">
              {formatPercent(summary.gainPct, { signed: true, decimals: 1 })}
            </p>
          </div>
        </div>

        {/* Allocation Donut + Breakdown */}
        <div className="mt-4 flex items-center gap-4">
          <div className="h-28 w-28 shrink-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={summary.segments}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={30}
                  outerRadius={46}
                  paddingAngle={2}
                  stroke="#ffffff"
                  strokeWidth={2}
                >
                  {summary.segments.map((seg) => (
                    <Cell key={seg.name} fill={seg.color} />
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

          <div className="flex-1 space-y-2.5 text-xs">
            {summary.segments.map((seg) => (
              <div key={seg.name} className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 font-medium text-ink">
                    <span
                      className="h-2.5 w-2.5 rounded-xs shrink-0"
                      style={{ backgroundColor: seg.color }}
                      aria-hidden="true"
                    />
                    {seg.name}
                  </span>
                  <span className="font-semibold text-ink tabular-nums">
                    {formatPercent(seg.pct, { decimals: 1 })}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-cream">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${seg.pct}%`, backgroundColor: seg.color }}
                  />
                </div>
              </div>
            ))}
            <p className="text-[11px] text-muted">
              Derived from 3 sample fixture rows · Invested {formatINR(summary.invested)}
            </p>
          </div>
        </div>

        {/* Verified quick-jump schemes */}
        <div className="mt-4 space-y-2 border-t border-border-warm pt-4">
          <p className="text-[11px] font-semibold text-muted-strong">
            Quick Research Links
          </p>
          {topSchemes.map((scheme) => (
            <Link
              key={scheme.schemeCode}
              to={`/mutual-funds/${scheme.schemeCode}`}
              className="group flex items-center justify-between gap-3 rounded-lg border border-border-warm bg-cream-subtle px-3 py-2 text-xs transition-colors hover:border-forest/40 hover:bg-surface"
            >
              <div className="min-w-0">
                <p className="truncate font-medium text-ink group-hover:text-forest">
                  {scheme.schemeName}
                </p>
                <p className="text-[11px] text-muted">
                  {scheme.category} · {scheme.plan} · AMFI {scheme.schemeCode}
                </p>
              </div>
              <ArrowRight className="h-3.5 w-3.5 text-muted group-hover:text-forest shrink-0" aria-hidden="true" />
            </Link>
          ))}
        </div>
      </div>

      {/* Bottom workspace strip */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border-warm pt-3 text-[11px] text-muted">
        <span className="inline-flex items-center gap-1">
          <PieChartIcon className="h-3.5 w-3.5 text-forest" aria-hidden="true" />
          9 Research Tools
        </span>
        <span className="inline-flex items-center gap-1">
          <BarChart3 className="h-3.5 w-3.5 text-forest" aria-hidden="true" />
          13 Calculators
        </span>
        <span className="inline-flex items-center gap-1">
          <ShieldCheck className="h-3.5 w-3.5 text-forest" aria-hidden="true" />
          In-Memory Privacy
        </span>
      </div>
    </div>
  );
}
