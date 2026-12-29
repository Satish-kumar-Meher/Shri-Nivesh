import { useState } from 'react';
import {
  Activity,
  ArrowRight,
  BarChart3,
  Layers,
  MessageCircle,
  PieChart,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  PortfolioHealthCheckModal,
  type PortfolioFundEntry,
} from './PortfolioHealthCheckModal';

const HEALTH_CHECK_BENEFITS = [
  {
    icon: Activity,
    title: 'Portfolio Risk Analysis',
    subtitle: 'Spot concentration, volatility, and downside exposure',
  },
  {
    icon: Layers,
    title: 'Fund Overlap Detection',
    subtitle: 'Identify duplicate holdings across similar schemes',
  },
  {
    icon: PieChart,
    title: 'Diversification Review',
    subtitle: 'Uncover sector, market-cap, and style gaps',
  },
  {
    icon: BarChart3,
    title: 'Asset Allocation Insights',
    subtitle: 'Align equity, debt, and liquidity with your goals',
  },
] as const;

export function HeroDashboardPreview() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [entries, setEntries] = useState<PortfolioFundEntry[]>([]);

  return (
    <div className="flex h-full flex-col justify-between rounded-2xl border border-border-warm bg-surface p-5 sm:p-6 shadow-xs">
      <div>
        <div className="inline-flex items-center gap-1.5 rounded-full border border-gold/40 bg-cream-subtle px-3 py-1 text-[11px] font-semibold tracking-wide text-gold-ink">
          <Sparkles className="h-3.5 w-3.5 text-gold-ink" aria-hidden="true" />
          <span>Free Portfolio Health Check</span>
        </div>

        <h2 className="mt-3.5 font-display text-xl sm:text-[22px] font-bold leading-snug tracking-tight text-forest">
          Is Your Mutual Fund Portfolio Really Healthy?
        </h2>

        <p className="mt-2 text-xs sm:text-[13px] leading-relaxed text-muted-strong">
          Discover hidden risks, overlapping investments, diversification gaps and opportunities in your portfolio.
        </p>

        <div className="mt-5 space-y-2.5">
          {HEALTH_CHECK_BENEFITS.map(({ icon: Icon, title, subtitle }) => (
            <div
              key={title}
              className="group flex items-start gap-3 rounded-xl border border-border-warm bg-cream-subtle px-3.5 py-2.5 transition-all duration-200 hover:-translate-y-0.5 hover:border-forest/35 hover:bg-surface hover:shadow-xs"
            >
              <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-forest/10 text-forest transition-colors duration-200 group-hover:bg-forest group-hover:text-gold">
                <Icon className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-xs sm:text-[13px] font-semibold text-ink transition-colors group-hover:text-forest">
                  {title}
                </p>
                <p className="mt-0.5 text-[11px] leading-snug text-muted">
                  {subtitle}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-5 border-t border-border-warm pt-4 space-y-2.5">
        <button
          type="button"
          onClick={() => setIsModalOpen(true)}
          className="group inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-forest px-5 text-sm font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:bg-forest-hover hover:shadow-sm cursor-pointer"
        >
          <MessageCircle className="h-4 w-4 text-gold shrink-0" aria-hidden="true" />
          <span>Unlock My Free Portfolio Report</span>
          <ArrowRight
            className="h-4 w-4 text-gold transition-transform duration-200 group-hover:translate-x-0.5 shrink-0"
            aria-hidden="true"
          />
        </button>

        <div className="flex items-center justify-center gap-1.5 text-[11px] text-muted">
          <ShieldCheck className="h-3.5 w-3.5 text-forest shrink-0" aria-hidden="true" />
          <span>100% Free &amp; Confidential · Opens pre-filled WhatsApp message</span>
        </div>
      </div>

      <PortfolioHealthCheckModal
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        entries={entries}
        onEntriesChange={setEntries}
      />
    </div>
  );
}
