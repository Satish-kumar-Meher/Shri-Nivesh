import { FileDown, Printer } from 'lucide-react';
import { Button } from '@/components/ui';
import { generatePortfolioPdfReport } from '@/utils/portfolioExport';
import { formatINR, formatPercent } from '@/utils/currency';
import { formatDisplayDate } from '@/utils/date';
import type {
  PortfolioOverviewMetrics,
  PortfolioRiskAnalytics,
} from '@/utils/portfolioXRay';

interface XRayReportViewProps {
  overview: PortfolioOverviewMetrics;
  risk: PortfolioRiskAnalytics | null;
}

export function XRayReportView({
  overview,
  risk,
}: XRayReportViewProps) {
  const analysisDateIso = new Date().toISOString().slice(0, 10);

  const handleDownloadPdf = () => {
    generatePortfolioPdfReport({
      overview,
      risk,
      analysisDateIso,
    });
  };

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-gold-ink">Portfolio X-Ray · Export &amp; Print</p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-ink">Portfolio report</h1>
          <p className="mt-1 text-sm text-muted-strong">
            Download a branded PDF portfolio summary or print cleanly straight from your browser.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" size="sm" onClick={handleDownloadPdf}>
            <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Download PDF Report</span>
          </Button>
          <Button variant="ghost" size="sm" onClick={() => window.print()}>
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Print Report</span>
          </Button>
        </div>
      </div>

      {/* Printable Report Sheet */}
      <article className="rounded-2xl border border-border-warm bg-surface p-6 sm:p-8 space-y-7 print-break-avoid">
        <header className="border-b-2 border-forest pb-5 flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <img
              src="/assets/aistudio/SHRINIVESH_38d10f4f.png"
              alt="ShriNivesh logo"
              width={40}
              height={40}
              className="h-10 w-10 rounded-lg object-cover shrink-0"
            />
            <div>
              <h2 className="font-display text-2xl font-bold text-forest">
                ShriNivesh — Portfolio X-Ray Report
              </h2>
              <p className="mt-1 text-xs text-muted">
                Date of Analysis: {formatDisplayDate(analysisDateIso)} · {overview.schemeCount} schemes · {overview.amcCount} AMCs
              </p>
            </div>
          </div>
          <div className="text-left sm:text-right">
            <p className="text-xs text-muted">Total Portfolio Value</p>
            <p className="font-display text-2xl font-bold text-ink tabular-nums">
              {formatINR(overview.totalValue)}
            </p>
          </div>
        </header>

        {/* Summary KPIs */}
        <section className="grid grid-cols-2 gap-4 sm:grid-cols-4 border-b border-border-warm pb-5 text-xs">
          <div>
            <p className="text-muted">Total Invested</p>
            <p className="mt-1 text-base font-bold text-ink tabular-nums">{formatINR(overview.totalInvested)}</p>
          </div>
          <div>
            <p className="text-muted">Unrealised P&amp;L</p>
            <p className="mt-1 text-base font-bold text-forest tabular-nums">{formatINR(overview.unrealizedGain)}</p>
          </div>
          <div>
            <p className="text-muted">Absolute Return</p>
            <p className="mt-1 text-base font-bold text-ink tabular-nums">
              {overview.absoluteReturnPct !== null ? formatPercent(overview.absoluteReturnPct, { signed: true }) : 'N/A'}
            </p>
          </div>
          <div>
            <p className="text-muted">Portfolio XIRR</p>
            <p className="mt-1 text-base font-bold text-forest tabular-nums">
              {overview.xirrPct !== null ? formatPercent(overview.xirrPct, { signed: true }) : 'Needs dates'}
            </p>
          </div>
        </section>

        {/* Asset Allocation & Schemes */}
        <section className="space-y-3 print-break-avoid">
          <h3 className="text-sm font-semibold text-ink">Scheme Summary</h3>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="border-b border-border-warm bg-cream-subtle font-semibold text-muted-strong">
                <tr>
                  <th className="px-3 py-2">Scheme</th>
                  <th className="px-3 py-2">Asset / Category</th>
                  <th className="px-3 py-2 text-right">Invested</th>
                  <th className="px-3 py-2 text-right">Current Value</th>
                  <th className="px-3 py-2 text-right">Weight</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-warm">
                {overview.schemeWeights.map(({ scheme, weightPct }) => (
                  <tr key={scheme.id}>
                    <td className="px-3 py-2 font-medium text-ink">{scheme.schemeName}</td>
                    <td className="px-3 py-2 text-muted">{scheme.assetClass} · {scheme.category}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{formatINR(scheme.investedAmount)}</td>
                    <td className="px-3 py-2 text-right font-semibold tabular-nums">{formatINR(scheme.currentValue)}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{formatPercent(weightPct, { decimals: 1 })}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Risk Summary */}
        {risk ? (
          <section className="grid grid-cols-2 gap-4 sm:grid-cols-4 rounded-xl border border-border-warm bg-cream-subtle p-4 text-xs print-break-avoid">
            <div>
              <p className="text-muted">Window CAGR</p>
              <p className="mt-1 font-bold text-ink tabular-nums">
                {risk.annualizedReturnPct !== null ? formatPercent(risk.annualizedReturnPct, { signed: true }) : 'N/A'}
              </p>
            </div>
            <div>
              <p className="text-muted">Volatility (Ann.)</p>
              <p className="mt-1 font-bold text-ink tabular-nums">
                {risk.annualizedVolatilityPct !== null ? formatPercent(risk.annualizedVolatilityPct) : 'N/A'}
              </p>
            </div>
            <div>
              <p className="text-muted">Max Drawdown</p>
              <p className="mt-1 font-bold text-[#a63a2b] tabular-nums">
                {risk.maxDrawdownPct !== null ? formatPercent(risk.maxDrawdownPct) : 'N/A'}
              </p>
            </div>
            <div>
              <p className="text-muted">Sharpe (Rf {risk.riskFreeRatePct.toFixed(1)}%)</p>
              <p className="mt-1 font-bold text-ink tabular-nums">
                {risk.sharpeRatio !== null ? risk.sharpeRatio.toFixed(2) : 'N/A'}
              </p>
            </div>
          </section>
        ) : null}

        {/* Methodology & Disclosures */}
        <footer className="border-t border-border-warm pt-4 text-[11px] leading-relaxed text-muted space-y-1.5">
          <p className="font-semibold text-ink">Methodology, Data Sources &amp; Disclosures</p>
          <p>
            <strong>Data Sources:</strong> Live NAVs and historical series sourced from official AMFI NAVAll.txt / MFapi.in.
          </p>
          <p>
            <strong>Privacy Guarantee:</strong> Personal portfolio values, units, invested amounts, and uploaded CSV/XLSX files stay strictly in browser memory and local storage — never sent to ShriNivesh servers.
          </p>
          <p>
            <strong>Disclaimer:</strong> Mutual fund investments are subject to market risks. Past performance may or may not be sustained in future. Read all scheme-related documents carefully before investing.
          </p>
        </footer>
      </article>
    </div>
  );
}
