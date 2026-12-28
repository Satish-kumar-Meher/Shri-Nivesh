import { ArrowRight, ChevronDown } from 'lucide-react';
import { SITE_CONFIG } from '@/config/site';

interface FundHouseMethodologyProps {
  amcName?: string | null;
}

export function FundHouseMethodology({ amcName }: FundHouseMethodologyProps) {
  const digitsOnly = SITE_CONFIG.phone.replace(/\D/g, '');
  const message = encodeURIComponent(
    amcName
      ? `Hi ShriNivesh, I have a question while reviewing ${amcName} on Fund House View.`
      : 'Hi ShriNivesh, I have a question while exploring mutual fund houses on ShriNivesh.'
  );
  const whatsappUrl = `https://wa.me/${digitsOnly}?text=${message}`;

  return (
    <div className="space-y-4">
      {/* 2-Column Bottom Row matching reference screenshot */}
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12">
        {/* Left: Collapsible How it works & assumptions */}
        <details className="group rounded-2xl border border-border-warm bg-surface lg:col-span-6">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-2xl px-5 py-4 text-sm font-bold text-ink transition-colors hover:bg-cream-subtle/50">
            <span>How it works &amp; assumptions</span>
            <ChevronDown
              className="h-4 w-4 shrink-0 text-muted transition-transform group-open:rotate-180"
              aria-hidden="true"
            />
          </summary>
          <div className="space-y-4 border-t border-border-warm px-5 py-4 text-xs leading-relaxed text-muted-strong">
            <div>
              <h3 className="mb-1.5 font-semibold text-ink">Scheme deduplication &amp; inclusion</h3>
              <ul className="list-disc space-y-1 pl-4">
                <li>
                  AMFI&apos;s daily NAVAll.txt lists Direct, Regular, Growth, and IDCW plans separately. ShriNivesh merges plan/option rows into unique fund families and prefers Growth over IDCW for return calculations.
                </li>
                <li>
                  By default, closed-ended funds, FMPs, and interval plans are excluded so counts reflect open-ended line-ups. Toggle &ldquo;Include FMPs &amp; closed-ended&rdquo; in the directory to view all rows.
                </li>
              </ul>
            </div>
            <div>
              <h3 className="mb-1.5 font-semibold text-ink">MFapi calculations &amp; peer quartiles</h3>
              <ul className="list-disc space-y-1 pl-4">
                <li>
                  1Y returns, 3Y/5Y annualized CAGR, annualized volatility, max historical drawdown, and 3Y rolling positive consistency are calculated directly from MFapi historical NAV observations.
                </li>
                <li>
                  &ldquo;In category&rdquo; quartiles and &ldquo;vs median&rdquo; compare each active open-ended scheme against all active peer schemes in the exact same AMFI sub-category across Indian AMCs (minimum 4 peers required; passive Index &amp; ETF funds are excluded).
                </li>
              </ul>
            </div>
            <div>
              <h3 className="mb-1.5 font-semibold text-ink">Current feed limitations</h3>
              <p>
                Neither AMFI NAVAll.txt nor MFapi publishes scheme-level AUM or TRI benchmark return series. ShriNivesh never fabricates missing AUM or benchmark return data.
              </p>
            </div>
          </div>
        </details>

        {/* Right: Deep Forest WhatsApp Card matching reference screenshot dark card */}
        <div className="rounded-2xl bg-forest p-6 text-white shadow-sm lg:col-span-6">
          <h3 className="text-lg font-bold tracking-tight text-white">
            Not sure what the numbers mean?
          </h3>
          <p className="mt-1.5 text-sm leading-relaxed text-white/80">
            Ask a question about this tool on WhatsApp ({SITE_CONFIG.phone}). For a specific result, include your assumptions or a screenshot.
          </p>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-flex items-center gap-2 rounded-full bg-gold px-5 py-2.5 text-sm font-semibold text-forest transition-opacity hover:opacity-90"
          >
            <span>Ask us</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </a>
        </div>
      </div>

      {/* Bottom Risk Disclaimer */}
      <p className="text-xs leading-relaxed text-muted">
        Results are calculated from live AMFI daily NAVAll.txt and MFapi historical NAV series for research and education only. They are not a promise of future returns. Mutual fund investments are subject to market risks; read all scheme-related documents carefully.
      </p>
    </div>
  );
}
