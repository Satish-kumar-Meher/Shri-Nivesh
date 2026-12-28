import { Link } from 'react-router-dom';
import { ArrowRight, ExternalLink, Mail, MessageCircle, Phone } from 'lucide-react';
import { Breadcrumb, PageContainer, SectionHeading } from '@/components/ui';
import { SITE_CONFIG } from '@/config/site';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';

const WHATSAPP_NUMBER = SITE_CONFIG.phone.replace(/\D/g, '');
const WHATSAPP_URL = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
  'Hi ShriNivesh, I have a question regarding your disclosures and policies.'
)}`;

const DISCLOSURE_SECTIONS = [
  { id: 'registration', label: 'Registration & status' },
  { id: 'commission', label: 'Commission disclosure' },
  { id: 'market-risk', label: 'Market risk & disclaimers' },
  { id: 'calculators', label: 'Calculators & assumptions' },
  { id: 'data-sources', label: 'Data sources & accuracy' },
  { id: 'benchmarks', label: 'Benchmarks & performance' },
  { id: 'portfolio-data', label: 'Portfolio & holdings limits' },
  { id: 'privacy', label: 'Privacy & data handling' },
  { id: 'grievance', label: 'Contact & grievances' },
] as const;

export function DisclosuresPage() {
  useDocumentTitle(
    'Disclosures & Privacy | ShriNivesh',
    'Registration status, mutual fund distributor commission disclosure, market risk disclaimers, calculator assumptions, data methodology, privacy policy, and grievance redressal.'
  );

  return (
    <div className="bg-cream">
      {/* Hero section */}
      <section className="border-b border-border-warm bg-surface">
        <PageContainer className="py-10 sm:py-14 lg:py-16 space-y-6">
          <Breadcrumb items={[{ label: 'Home', to: '/' }, { label: 'Disclosures & Privacy' }]} />
          <div className="max-w-3xl space-y-3">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-gold-ink">
              Disclosures &amp; Privacy
            </p>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight text-ink leading-[1.12]">
              The fine print, in plain words.
            </h1>
            <p className="text-base sm:text-lg leading-relaxed text-muted-strong max-w-2xl">
              How ShriNivesh handles regulatory status, commissions, fund data, calculator assumptions, your privacy, and investor questions or complaints.
            </p>
          </div>
        </PageContainer>
      </section>

      <PageContainer className="py-10 sm:py-14 lg:py-16">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[240px_minmax(0,1fr)] xl:gap-12">
          {/* Quick navigation */}
          <aside aria-label="Disclosures quick navigation" className="lg:sticky lg:top-24 lg:self-start">
            <div className="rounded-xl border border-border-warm bg-surface p-5 space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-ink">
                Find what you need
              </h2>
              <nav className="grid grid-cols-1 gap-1 sm:grid-cols-2 lg:grid-cols-1">
                {DISCLOSURE_SECTIONS.map((item) => (
                  <a
                    key={item.id}
                    href={`#${item.id}`}
                    className="rounded-md px-2.5 py-1.5 text-sm text-muted-strong hover:bg-cream hover:text-forest transition-colors"
                  >
                    {item.label}
                  </a>
                ))}
              </nav>
            </div>
          </aside>

          {/* Legal content */}
          <div className="space-y-6">
            {/* 1. Registration */}
            <section
              id="registration"
              className="scroll-mt-24 rounded-xl border border-border-warm bg-surface p-6 sm:p-8 space-y-3"
            >
              <h2 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-ink">
                Registration and regulatory status
              </h2>
              <p className="text-sm sm:text-[15px] leading-relaxed text-muted-strong">
                {SITE_CONFIG.registrationNote}
              </p>
              <p className="text-sm sm:text-[15px] leading-relaxed text-muted-strong">
                ShriNivesh is <strong className="font-semibold text-ink">not</strong> a SEBI-registered Investment Adviser (IA), Research Analyst (RA), or Portfolio Manager (PMS). Content, research tools, and calculators on this site are provided for educational and informational purposes to support your understanding of Indian mutual funds — they do not constitute personalized investment, legal, or tax advice.
              </p>
            </section>

            {/* 2. Commission disclosure */}
            <section
              id="commission"
              className="scroll-mt-24 rounded-xl border border-border-warm bg-surface p-6 sm:p-8 space-y-3"
            >
              <h2 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-ink">
                Mutual fund distributor commission disclosure
              </h2>
              <p className="text-sm sm:text-[15px] leading-relaxed text-muted-strong">
                Where investments are facilitated in <strong className="font-semibold text-ink">Regular plans</strong> through mutual fund distribution services, the respective Asset Management Company (AMC) pays a trail commission to the distributor. This commission is already included inside the scheme’s Total Expense Ratio (TER) and is not charged separately to the investor.
              </p>
              <p className="text-sm sm:text-[15px] leading-relaxed text-muted-strong">
                Applicable scheme-level commission disclosures are available on request before any investment decision. You may also invest directly in <strong className="font-semibold text-ink">Direct plans</strong> with the AMC or independent platforms, which carry lower expense ratios and do not include distributor support.
              </p>
            </section>

            {/* 3. Market risk */}
            <section
              id="market-risk"
              className="scroll-mt-24 rounded-xl border border-border-warm bg-surface p-6 sm:p-8 space-y-3"
            >
              <h2 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-ink">
                Market risk and investment disclaimers
              </h2>
              <p className="text-sm sm:text-[15px] font-medium leading-relaxed text-ink">
                {SITE_CONFIG.riskDisclaimer}
              </p>
              <p className="text-sm sm:text-[15px] leading-relaxed text-muted-strong">
                Mutual fund returns fluctuate with market conditions, interest rates, credit events, and liquidity. Neither principal nor returns are guaranteed. Before investing, please read the Scheme Information Document (SID), Key Information Memorandum (KIM), and Statement of Additional Information (SAI) issued by the relevant mutual fund house.
              </p>
            </section>

            {/* 4. Calculators */}
            <section
              id="calculators"
              className="scroll-mt-24 rounded-xl border border-border-warm bg-surface p-6 sm:p-8 space-y-3"
            >
              <h2 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-ink">
                Calculator assumptions and limitations
              </h2>
              <ul className="space-y-2.5 text-sm sm:text-[15px] leading-relaxed text-muted-strong list-disc pl-5">
                <li>
                  <strong className="font-semibold text-ink">Illustrative math only:</strong> Projections in the Wealth &amp; Goal Calculator, SWP Calculator, Goal-Based SIP Planner, EMI Calculator, Life Cover estimator, Asset Allocation model, Rebalancing planner, and NPV Calculator are driven solely by the numbers and return rates you enter. Real-world market returns vary unevenly year to year.
                </li>
                <li>
                  <strong className="font-semibold text-ink">Stress tests &amp; Monte Carlo:</strong> Retirement Stress Test and SWP Sustainability Matrix use simplified return, volatility, and inflation assumptions (including seeded simulations) to illustrate range-of-outcome sensitivity — not to predict future wealth.
                </li>
                <li>
                  <strong className="font-semibold text-ink">Tax Estimator limitations:</strong> The MF Tax Estimator models illustrative Indian capital gains rules under Finance (No. 2) Act, 2024. Actual tax liability depends on grandfathering dates, holding-period reclassification, rebate eligibility, surcharge slabs, and statutory changes. Always verify with a qualified tax adviser before filing.
                </li>
              </ul>
            </section>

            {/* 5. Fund data sources */}
            <section
              id="data-sources"
              className="scroll-mt-24 rounded-xl border border-border-warm bg-surface p-6 sm:p-8 space-y-3"
            >
              <h2 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-ink">
                Fund data sources, methodology and accuracy limitations
              </h2>
              <p className="text-sm sm:text-[15px] leading-relaxed text-muted-strong">
                ShriNivesh relies on publicly accessible feeds and third-party APIs rather than proprietary paid data terminals:
              </p>
              <ul className="space-y-2 text-sm sm:text-[15px] leading-relaxed text-muted-strong list-disc pl-5">
                <li>AMFI official <code className="text-xs font-mono bg-cream-subtle px-1.5 py-0.5 rounded border border-border-warm">NAVAll.txt</code> daily feed for scheme names, ISINs, categories, and latest NAVs.</li>
                <li><code className="text-xs font-mono bg-cream-subtle px-1.5 py-0.5 rounded border border-border-warm">MFapi.in</code> for historical NAV series used in charts, rolling returns, drawdowns, and backtests.</li>
                <li>Value Research RSS XML feed for mutual fund news headlines.</li>
                <li>Finnhub API (via server-side proxy) for broader financial market news.</li>
              </ul>
              <p className="text-sm sm:text-[15px] leading-relaxed text-muted-strong">
                Every reasonable effort is made to process public feeds accurately, but upstream delays, missing NAV dates, scheme mergers, name changes, or API outages can occur. Unavailable metrics (such as live AUM or TER when not present in verified feeds) are omitted rather than estimated. Please cross-check critical figures on the AMC or AMFI website before making any financial transaction.
              </p>
              <p className="pt-1">
                <Link
                  to="/data-sources"
                  className="inline-flex items-center gap-1 text-sm font-semibold text-forest hover:underline underline-offset-4"
                >
                  <span>Inspect live data sources</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </p>
            </section>

            {/* 6. Benchmarks & performance methodology */}
            <section
              id="benchmarks"
              className="scroll-mt-24 rounded-xl border border-border-warm bg-surface p-6 sm:p-8 space-y-3"
            >
              <h2 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-ink">
                Benchmark and performance calculation methodology
              </h2>
              <ul className="space-y-2.5 text-sm sm:text-[15px] leading-relaxed text-muted-strong list-disc pl-5">
                <li>
                  <strong className="font-semibold text-ink">Trailing &amp; point-to-point returns:</strong> Returns for periods under 1 year are shown as simple absolute percentage change; periods of 1 year or longer are annualized as CAGR using exact calendar day counts between published NAV dates.
                </li>
                <li>
                  <strong className="font-semibold text-ink">Rolling returns, SIP &amp; SWP backtests:</strong> Calculated on actual historical Growth-option NAV records matching the closest available business day when a chosen date falls on a market holiday or weekend.
                </li>
                <li>
                  <strong className="font-semibold text-ink">Category peers vs. official TRI benchmarks:</strong> In Fund House View and peer comparison screens, category peer medians are computed dynamically from available live NAV histories across AMCs in the same plan (Direct or Regular). ShriNivesh does not currently bundle licensed NSE/BSE Total Return Index (TRI) benchmark feeds; please refer to official AMC factsheets for official scheme-benchmark comparisons.
                </li>
              </ul>
            </section>

            {/* 7. Portfolio & holdings limitations */}
            <section
              id="portfolio-data"
              className="scroll-mt-24 rounded-xl border border-border-warm bg-surface p-6 sm:p-8 space-y-3"
            >
              <h2 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-ink">
                Portfolio and holdings data limitations
              </h2>
              <p className="text-sm sm:text-[15px] leading-relaxed text-muted-strong">
                ShriNivesh does not display AMC monthly underlying equity, debt, or sector portfolio holdings disclosures, and does not perform stock-level portfolio overlap analysis.
              </p>
              <p className="text-sm sm:text-[15px] leading-relaxed text-muted-strong">
                In <strong className="font-semibold text-ink">Portfolio X-Ray</strong>, all analytics — asset mix, AMC concentration, volatility, drawdowns, and correlation — are computed strictly from the schemes and rupee values you enter manually or upload via CSV/XLSX. Results depend directly on the accuracy and completeness of the file you provide and on matched AMFI/MFapi NAV records.
              </p>
            </section>

            {/* 8. Privacy policy & user data handling */}
            <section
              id="privacy"
              className="scroll-mt-24 rounded-xl border border-border-warm bg-surface p-6 sm:p-8 space-y-3"
            >
              <h2 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-ink">
                Privacy policy and user data handling
              </h2>
              <ul className="space-y-2.5 text-sm sm:text-[15px] leading-relaxed text-muted-strong list-disc pl-5">
                <li>
                  <strong className="font-semibold text-ink">No accounts or tracking cookies:</strong> You can browse research tools, calculators, and news without creating an account. We do not use advertising cookies or cross-site marketing trackers.
                </li>
                <li>
                  <strong className="font-semibold text-ink">Browser-only inputs:</strong> Uploaded Portfolio X-Ray CSV/XLSX files, manual holdings, and calculator figures are processed inside your browser memory and are not stored on ShriNivesh servers.
                </li>
                <li>
                  <strong className="font-semibold text-ink">Shareable links:</strong> Page URLs may include non-sensitive filters (such as scheme codes or date windows) so you can bookmark or share a view. Personal rupee values and portfolio files are never placed into URLs.
                </li>
                <li>
                  <strong className="font-semibold text-ink">WhatsApp messages:</strong> Our Start Investing flow prepares a pre-filled WhatsApp summary locally in your browser. Nothing is transmitted to ShriNivesh unless you choose to open WhatsApp and press Send yourself.
                </li>
                <li>
                  <strong className="font-semibold text-ink">Web fonts &amp; external links:</strong> Pages load standard web fonts (such as Google Fonts) and link out to public news sources, AMFI, or SEBI portals. Those external sites follow their own privacy policies.
                </li>
              </ul>
              <div className="flex flex-wrap gap-5 pt-2 text-sm">
                <Link to="/privacy-policy" className="font-medium text-forest hover:underline underline-offset-4">
                  Full Privacy Policy →
                </Link>
                <Link to="/terms" className="font-medium text-forest hover:underline underline-offset-4">
                  Terms &amp; Conditions →
                </Link>
              </div>
            </section>

            {/* 9. Contact & grievance redressal */}
            <section
              id="grievance"
              className="scroll-mt-24 rounded-xl border border-border-warm bg-surface p-6 sm:p-8 space-y-4"
            >
              <h2 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-ink">
                Contact details and investor grievance process
              </h2>
              <p className="text-sm sm:text-[15px] leading-relaxed text-muted-strong">
                If you notice a data discrepancy, have a question about a disclosure, or wish to raise a complaint, please reach out directly. We aim to respond within 2 working days.
              </p>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <a
                  href={`mailto:${SITE_CONFIG.email}`}
                  className="flex items-center gap-3 rounded-lg border border-border-warm bg-cream-subtle p-4 hover:border-forest/40 transition-colors"
                >
                  <Mail className="h-4 w-4 text-forest shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="text-xs text-muted">Email</p>
                    <p className="text-sm font-semibold text-ink truncate">{SITE_CONFIG.email}</p>
                  </div>
                </a>
                <a
                  href={WHATSAPP_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-3 rounded-lg border border-border-warm bg-cream-subtle p-4 hover:border-forest/40 transition-colors"
                >
                  <Phone className="h-4 w-4 text-forest shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="text-xs text-muted">Phone / WhatsApp</p>
                    <p className="text-sm font-semibold text-ink tabular-nums">{SITE_CONFIG.phone}</p>
                  </div>
                </a>
              </div>

              <p className="text-xs sm:text-sm leading-relaxed text-muted-strong">
                Office location: <strong className="font-medium text-ink">{SITE_CONFIG.location}</strong>
              </p>

              <div className="rounded-lg border border-border-warm bg-cream-subtle p-4 text-xs sm:text-sm leading-relaxed text-muted-strong space-y-1.5">
                <p className="font-semibold text-ink">Escalation channels</p>
                <p>
                  For scheme-specific transaction or folio issues, please also contact the Investor Service Officer of the respective mutual fund house (AMC) or Registrar &amp; Transfer Agent (CAMS / KFintech). If a complaint remains unresolved, investors can lodge it with SEBI through the official{' '}
                  <a
                    href="https://scores.sebi.gov.in"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-0.5 font-semibold text-forest hover:underline"
                  >
                    <span>SEBI SCORES portal</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                  .
                </p>
              </div>
            </section>

            {/* Bottom CTA card */}
            <section className="rounded-2xl bg-forest px-6 py-7 sm:px-8 sm:py-8 text-white flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <h2 className="font-display text-xl sm:text-2xl font-semibold text-white">
                  Have a question about any disclosure?
                </h2>
                <p className="text-sm text-[#d3e2dc]">
                  Message us on WhatsApp or review your goals with our guided checklist.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <Link
                  to="/invest"
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-gold px-4 text-sm font-semibold text-forest hover:bg-[#d8b46e] transition-colors whitespace-nowrap"
                >
                  <span>Start Investing</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
                <a
                  href={WHATSAPP_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-4 text-sm font-semibold text-white hover:bg-white/20 transition-colors whitespace-nowrap"
                >
                  <MessageCircle className="h-4 w-4 text-gold" aria-hidden="true" />
                  <span>WhatsApp</span>
                </a>
              </div>
            </section>
          </div>
        </div>
      </PageContainer>
    </div>
  );
}

export function PrivacyPolicyPage() {
  useDocumentTitle('Privacy Policy | ShriNivesh', 'ShriNivesh privacy policy covering client-side portfolio analysis and data handling.');

  return (
    <PageContainer size="narrow" className="py-6 sm:py-8 lg:py-10 space-y-6">
      <Breadcrumb items={[{ label: 'Home', to: '/' }, { label: 'Privacy Policy' }]} />
      <SectionHeading as="h1" eyebrow="Legal" title="Privacy policy" />
      <div className="space-y-4 rounded-xl border border-border-warm bg-surface p-6 sm:p-8 text-sm leading-relaxed text-muted-strong">
        <p>
          ShriNivesh is designed around privacy by default. Portfolio CSV/XLSX imports and manual Portfolio X-Ray inputs are processed strictly inside browser memory and are not stored on our servers.
        </p>
        <p>
          We do not require user accounts, do not place advertising or cross-site tracking cookies, and do not auto-transmit your Start Investing answers — WhatsApp messages are prepared locally until you choose to open WhatsApp and send them.
        </p>
        <p>
          Non-sensitive tool filter parameters (such as scheme codes or chart ranges) may appear in page URLs to enable sharing. User portfolio entries and rupee values are never encoded into URLs.
        </p>
        <p>
          For full compliance details, visit{' '}
          <Link to="/disclosures#privacy" className="font-medium text-forest hover:underline">
            Disclosures &amp; Privacy
          </Link>
          . For privacy questions, contact{' '}
          <a href={`mailto:${SITE_CONFIG.email}`} className="font-medium text-forest hover:underline">
            {SITE_CONFIG.email}
          </a>
          .
        </p>
      </div>
    </PageContainer>
  );
}

export function TermsPage() {
  useDocumentTitle('Terms & Conditions | ShriNivesh', 'Terms of use for ShriNivesh research tools and financial calculators.');

  return (
    <PageContainer size="narrow" className="py-6 sm:py-8 lg:py-10 space-y-6">
      <Breadcrumb items={[{ label: 'Home', to: '/' }, { label: 'Terms & Conditions' }]} />
      <SectionHeading as="h1" eyebrow="Legal" title="Terms and conditions" />
      <div className="space-y-4 rounded-xl border border-border-warm bg-surface p-6 sm:p-8 text-sm leading-relaxed text-muted-strong">
        <p>
          All content, calculators, backtests, and portfolio diagnostics provided on ShriNivesh are for educational and informational research purposes only. They do not constitute legal, tax, or investment advice.
        </p>
        <p>
          Users should independently verify scheme details, NAVs, taxes, and offer documents from official AMC or AMFI publications before making any financial commitment.
        </p>
        <p>
          See our{' '}
          <Link to="/disclosures" className="font-medium text-forest hover:underline">
            Disclosures &amp; Privacy
          </Link>{' '}
          page for registration status, commission disclosures, data methodology, and grievance redressal.
        </p>
      </div>
    </PageContainer>
  );
}
