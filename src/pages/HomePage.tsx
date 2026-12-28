import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Calculator,
  Compass,
  Layers,
  LineChart,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import { Button, PageContainer, SectionHeading } from '@/components/ui';
import { GlobalLiveSearchBox } from '@/components/layout/GlobalLiveSearchBox';
import { CATEGORY_DIRECTORY, SCHEME_DIRECTORY_FIXTURES } from '@/constants/fixtures';
import { CALCULATOR_MODULES, RESEARCH_MODULES } from '@/config/navigation';
import { SITE_CONFIG } from '@/config/site';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { QuickSipPreviewCard } from '@/features/financial-planning/QuickSipPreviewCard';
import { PortfolioAnalyticsPreview } from '@/features/portfolio-analytics/PortfolioAnalyticsPreview';
import { NewsFeedPanel } from '@/features/news/NewsFeedPanel';
import { InvestorFaqSection } from '@/features/home/InvestorFaqSection';
import { HeroDashboardPreview } from '@/features/home/HeroDashboardPreview';

const POPULAR_SCHEMES = SCHEME_DIRECTORY_FIXTURES.filter((scheme) =>
  ['122639', '125497', '135762', '143260'].includes(scheme.schemeCode)
);

const RESEARCH_HIGHLIGHTS = RESEARCH_MODULES.slice(0, 6);
const PLANNING_HIGHLIGHTS = CALCULATOR_MODULES.filter((mod) =>
  ['wealth-calculator', 'goal-planner', 'swp'].includes(mod.slug)
);
const TOOL_HIGHLIGHTS = CALCULATOR_MODULES.filter((mod) =>
  [
    'wealth-calculator',
    'swp',
    'emi',
    'life-cover',
    'cagr-xirr',
    'npv',
    'goal-planner',
    'tax-estimator',
  ].includes(mod.slug)
);

const TRUST_COMMITMENTS = [
  {
    icon: LineChart,
    title: 'Official NAV Roadmap',
    description:
      'Designed around official AMFI NAVAll.txt and MFapi daily histories — never fabricated return curves.',
  },
  {
    icon: Calculator,
    title: 'Explicit Assumptions',
    description:
      'Forward projections clearly label assumed compounding rates and keep tax/inflation caveats visible.',
  },
  {
    icon: Layers,
    title: 'Transparent Data Scope',
    description:
      'Unverified TERs and AUMs stay marked unavailable instead of guessed.',
  },
  {
    icon: ShieldCheck,
    title: 'Browser-Only Privacy',
    description:
      'Portfolio X-Ray processes uploaded CSV portfolio files strictly in browser memory with zero server storage.',
  },
] as const;

export function HomePage() {
  useDocumentTitle(
    'ShriNivesh — Mutual Fund Research, Calculators & Portfolio Analytics',
    'Calm, transparent Indian mutual fund research, planning calculators, Portfolio X-Ray analytics, and live financial and mutual fund news.'
  );

  return (
    <div className="space-y-16 lg:space-y-24 pb-4">
      {/* 1. Hero Section */}
      <section className="pt-6 sm:pt-10 lg:pt-12">
        <PageContainer>
          <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
            <div className="lg:col-span-7 flex flex-col justify-between rounded-2xl bg-forest p-7 sm:p-10 lg:p-12 text-white">
              <div>
                <p className="text-xs font-medium tracking-wide text-gold">
                  ShriNivesh · Mutual Fund Research &amp; Wealth Planning
                </p>
                <h1 className="mt-4 font-display text-[32px] sm:text-[42px] lg:text-[48px] font-bold leading-[1.08] tracking-tight text-white">
                  Clarity for every mutual fund decision.
                </h1>
                <p className="mt-4 max-w-[54ch] text-sm sm:text-base leading-relaxed text-[#e2ebe7]">
                  Research Indian mutual funds, model disciplined SIP and retirement plans, examine portfolio allocation and risk, and follow live market and mutual fund news in one calm workspace.
                </p>

                <div className="mt-7 flex flex-wrap items-center gap-3">
                  <Link
                    to="/invest"
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-gold px-5 text-sm font-semibold text-[#172822] hover:bg-[#e1a866] transition-colors whitespace-nowrap"
                  >
                    <span>Start Investing</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <Link
                    to="/mutual-funds"
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-white/25 bg-white/10 px-5 text-sm font-medium text-white hover:bg-white/15 transition-colors whitespace-nowrap"
                  >
                    <span>Explore Mutual Funds</span>
                  </Link>
                  <Link
                    to="/portfolio-xray"
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-white/20 px-4 text-sm font-medium text-[#e2ebe7] hover:bg-white/10 transition-colors whitespace-nowrap"
                  >
                    <span>Portfolio X-Ray</span>
                  </Link>
                </div>
              </div>

              <div className="mt-9 pt-6 border-t border-white/15 space-y-3">
                <GlobalLiveSearchBox
                  placeholder="Search schemes, AMFI codes, calculators, or research tools..."
                  ariaLabel="Search schemes, AMFI codes, calculators, or research tools"
                  showSlashHint
                  inputClassName="h-11 bg-surface text-ink border-transparent focus:border-gold focus:ring-gold/30"
                />

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#cfe0d9]">
                  <span className="w-full sm:w-auto text-[#b8cec6]">Popular:</span>
                  <Link to="/mutual-funds/122639" className="underline underline-offset-4 hover:text-white whitespace-nowrap">
                    Parag Parikh Flexi Cap
                  </Link>
                  <Link to="/mutual-funds/125497" className="underline underline-offset-4 hover:text-white whitespace-nowrap">
                    SBI Small Cap
                  </Link>
                  <Link to="/calculators/wealth-calculator" className="underline underline-offset-4 hover:text-white whitespace-nowrap">
                    Wealth &amp; Goal Calculator
                  </Link>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5">
              <HeroDashboardPreview />
            </div>
          </div>
        </PageContainer>
      </section>

      {/* 2. Trust & Credibility Section (Strictly verified business info; zero invented ARN/years/awards) */}
      <section>
        <PageContainer className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {TRUST_COMMITMENTS.map(({ icon: Icon, title, description }) => (
              <div
                key={title}
                className="rounded-xl border border-border-warm bg-surface p-5"
              >
                <Icon className="h-4 w-4 text-forest" aria-hidden="true" />
                <h2 className="mt-3 text-sm font-semibold text-ink">{title}</h2>
                <p className="mt-1.5 text-xs leading-relaxed text-muted-strong">{description}</p>
              </div>
            ))}
          </div>

          <div className="flex flex-col gap-4 rounded-xl border border-border-warm bg-surface p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-ink">
                ShriNivesh · Registration &amp; Compliance
              </p>
              <p className="text-xs leading-relaxed text-muted-strong max-w-[68ch]">
                {SITE_CONFIG.registrationNote} We intentionally omit unverified client counts, awards, testimonials, or placeholder dates.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted-strong shrink-0">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-forest" aria-hidden="true" />
                {SITE_CONFIG.location}
              </span>
              <a
                href={`mailto:${SITE_CONFIG.email}`}
                className="inline-flex items-center gap-1.5 hover:text-forest transition-colors"
              >
                <Mail className="h-3.5 w-3.5 text-forest" aria-hidden="true" />
                {SITE_CONFIG.email}
              </a>
              <a
                href={`tel:${SITE_CONFIG.phone.replace(/\s+/g, '')}`}
                className="inline-flex items-center gap-1.5 hover:text-forest transition-colors tabular-nums"
              >
                <Phone className="h-3.5 w-3.5 text-forest" aria-hidden="true" />
                {SITE_CONFIG.phone}
              </a>
              <Link
                to="/disclosures"
                className="font-medium text-forest underline underline-offset-4 hover:text-forest-hover"
              >
                Read Disclosures
              </Link>
            </div>
          </div>
        </PageContainer>
      </section>

      {/* 3. Mutual Fund Discovery */}
      <section>
        <PageContainer className="space-y-8">
          <SectionHeading
            eyebrow="Mutual Fund Discovery"
            title="Find and research schemes across categories"
            description="Search by scheme name, fund house, or AMFI code, jump into verified directory entries, or explore by SEBI asset class."
            action={
              <Link
                to="/mutual-funds"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-forest hover:underline whitespace-nowrap"
              >
                <span>Open full directory</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            }
          />

          <div className="rounded-2xl border border-border-warm bg-surface p-5 sm:p-6 space-y-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <GlobalLiveSearchBox
                className="flex-1 min-w-0"
                placeholder="Search e.g. Parag Parikh Flexi Cap, SBI Small Cap, 122639..."
                ariaLabel="Search mutual fund schemes by name, AMC, or AMFI code"
                includeTools={false}
                inputClassName="h-11 bg-cream-subtle"
              />
              <Link to="/mutual-funds">
                <Button variant="primary" className="w-full sm:w-auto">
                  Browse All Schemes
                </Button>
              </Link>
            </div>

            <div>
              <div className="mb-3 flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-ink">
                  Popular Verified Directory Entries
                </p>
                <p className="text-[11px] text-muted">
                  Live AMFI NAV directory &amp; MFapi history
                </p>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {POPULAR_SCHEMES.map((scheme) => (
                  <Link
                    key={scheme.schemeCode}
                    to={`/mutual-funds/${scheme.schemeCode}`}
                    className="group flex flex-col justify-between rounded-xl border border-border-warm bg-cream-subtle p-4 transition-colors hover:border-forest/40 hover:bg-surface"
                  >
                    <div>
                      <p className="text-[11px] text-gold-ink font-medium">
                        {scheme.category} · {scheme.plan}
                      </p>
                      <h3 className="mt-1 text-sm font-semibold leading-snug text-ink group-hover:text-forest transition-colors line-clamp-2">
                        {scheme.schemeName}
                      </h3>
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-2 text-[11px] text-muted border-t border-border-warm pt-2.5">
                      <span className="tabular-nums">AMFI {scheme.schemeCode}</span>
                      <span className="font-medium text-forest inline-flex items-center gap-1">
                        View
                        <ArrowRight className="h-3 w-3" aria-hidden="true" />
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {CATEGORY_DIRECTORY.map((category) => (
              <Link
                key={category.id}
                to={`/mutual-funds?assetClass=${encodeURIComponent(category.assetClass)}`}
                className="group rounded-xl border border-border-warm bg-surface p-5 transition-colors hover:border-forest/40"
              >
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-base font-semibold text-ink group-hover:text-forest transition-colors">
                    {category.name}
                  </h3>
                  <ArrowRight
                    className="h-4 w-4 text-muted group-hover:text-forest transition-colors shrink-0"
                    aria-hidden="true"
                  />
                </div>
                <p className="mt-2 text-sm leading-relaxed text-muted-strong">
                  {category.summary}
                </p>
              </Link>
            ))}
          </div>
        </PageContainer>
      </section>

      {/* 4. Interactive Financial Planning Preview */}
      <section>
        <PageContainer className="space-y-6">
          <SectionHeading
            eyebrow="Interactive Planning Preview"
            title="Plan with realistic compounding assumptions"
            description="Adjust monthly contribution, time horizon, and return assumption to illustrate how long-term disciplined investing builds value over time."
            action={
              <Link
                to="/calculators/wealth-calculator"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-forest hover:underline whitespace-nowrap"
              >
                <span>Open Wealth &amp; Goal Calculator</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            }
          />
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
            <div className="lg:col-span-7">
              <QuickSipPreviewCard />
            </div>
            <div className="lg:col-span-5 flex flex-col justify-between rounded-2xl border border-border-warm bg-surface p-6 sm:p-7 space-y-6">
              <div className="space-y-3">
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-cream text-forest">
                  <Compass className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="text-lg font-bold text-ink">
                  Connect assumptions to real life goals
                </h3>
                <p className="text-sm leading-relaxed text-muted-strong">
                  Every projection separates nominal compounding from inflation-adjusted purchasing power so goals stay grounded.
                </p>
              </div>

              <div className="space-y-2.5 border-t border-border-warm pt-4">
                {PLANNING_HIGHLIGHTS.map((item) => (
                  <Link
                    key={item.slug}
                    to={item.to}
                    className="group flex items-center justify-between gap-3 rounded-lg border border-border-warm bg-cream-subtle px-4 py-3 transition-colors hover:border-forest/40 hover:bg-surface"
                  >
                    <div>
                      <p className="text-sm font-semibold text-ink group-hover:text-forest transition-colors">
                        {item.title}
                      </p>
                      <p className="text-xs text-muted line-clamp-1">{item.description}</p>
                    </div>
                    <ArrowRight
                      className="h-4 w-4 text-muted group-hover:text-forest shrink-0"
                      aria-hidden="true"
                    />
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </PageContainer>
      </section>

      {/* 5. Investment Planning & Mutual Fund Research Suite */}
      <section>
        <PageContainer className="space-y-6">
          <SectionHeading
            eyebrow="Mutual Fund Research Suite"
            title="Evaluate history, consistency, and risk"
            description="Dedicated modules built around aligned daily NAV histories and transparent methodology."
            action={
              <Link
                to="/research"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-forest hover:underline whitespace-nowrap"
              >
                <span>View all 9 research tools</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            }
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {RESEARCH_HIGHLIGHTS.map((tool) => (
              <Link
                key={tool.slug}
                to={tool.to}
                className="group flex flex-col justify-between rounded-xl border border-border-warm bg-surface p-5 transition-colors hover:border-forest/40"
              >
                <div>
                  <p className="text-xs text-muted">
                    {tool.group} · {tool.phaseTarget}
                  </p>
                  <h3 className="mt-1.5 text-base font-semibold text-ink group-hover:text-forest transition-colors">
                    {tool.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-strong">
                    {tool.description}
                  </p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-forest">
                  Explore tool
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </Link>
            ))}
          </div>
        </PageContainer>
      </section>

      {/* 6. Portfolio Analytics Preview */}
      <section>
        <PageContainer>
          <PortfolioAnalyticsPreview />
        </PageContainer>
      </section>

      {/* 7. Financial Tools Preview */}
      <section>
        <PageContainer className="space-y-6">
          <SectionHeading
            eyebrow="Financial Tools & Calculators"
            title="Calculators for wealth, loans, and returns"
            description="Structured, distraction-free tools covering systematic investments, goals, withdrawals, loans, taxes, and CAGR/XIRR."
            action={
              <Link
                to="/calculators"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-forest hover:underline whitespace-nowrap"
              >
                <span>View all {CALCULATOR_MODULES.length} tools</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            }
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {TOOL_HIGHLIGHTS.map((calc) => (
              <Link
                key={calc.slug}
                to={calc.to}
                className="group flex flex-col justify-between rounded-xl border border-border-warm bg-surface p-5 transition-colors hover:border-forest/40"
              >
                <div>
                  <p className="text-[11px] font-medium text-gold-ink">{calc.group}</p>
                  <h3 className="mt-1.5 text-[15px] font-semibold text-ink group-hover:text-forest transition-colors">
                    {calc.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted-strong">
                    {calc.description}
                  </p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-forest">
                  Open
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </Link>
            ))}
          </div>
        </PageContainer>
      </section>

      {/* 8. Latest Market News (General Markets / Finnhub + fallback commentary) */}
      <section>
        <PageContainer className="space-y-6">
          <SectionHeading
            eyebrow="Market Coverage"
            title="Latest market news"
            description="Broader equity, IPO, and financial market headlines with publisher attribution, publication dates, and direct outbound links."
            action={
              <Link
                to="/news/financial"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-forest hover:underline whitespace-nowrap"
              >
                <span>View All News</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            }
          />
          <NewsFeedPanel feedType="financial" limit={3} columns={3} />
        </PageContainer>
      </section>

      {/* 9. Mutual Fund News Preview (Separated Value Research RSS stream) */}
      <section>
        <PageContainer className="space-y-6">
          <SectionHeading
            eyebrow="Mutual Fund Industry · Value Research RSS"
            title="Mutual fund news"
            description="Scheme revisions, fund-house updates, and Indian mutual fund industry developments separated cleanly from general market headlines."
            action={
              <Link
                to="/news/mutual-funds"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-forest hover:underline whitespace-nowrap"
              >
                <span>View Mutual Fund News</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            }
          />
          <NewsFeedPanel feedType="mutual-fund" limit={3} columns={3} showNotice={false} />
        </PageContainer>
      </section>

      {/* 10. Investor Education / FAQ */}
      <section>
        <PageContainer>
          <InvestorFaqSection />
        </PageContainer>
      </section>

      {/* 11. Final Contact CTA */}
      <section>
        <PageContainer>
          <div className="rounded-2xl bg-forest px-6 py-10 sm:px-10 sm:py-12 lg:flex lg:items-center lg:justify-between lg:gap-10 text-white">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-medium text-gold">Connect With ShriNivesh</p>
              <h2 className="font-display text-2xl sm:text-[32px] font-bold leading-tight text-white">
                Have a question about mutual fund research or planning tools?
              </h2>
              <p className="text-sm sm:text-base leading-relaxed text-[#dce8e3]">
                Reach out to report a data question, request a tool walkthrough, or connect with the ShriNivesh team directly.
              </p>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3 lg:mt-0 lg:shrink-0">
              <Link
                to="/invest"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-gold px-5 text-sm font-semibold text-[#172822] hover:bg-[#e1a866] transition-colors whitespace-nowrap"
              >
                <span>Start Investing</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                to="/contact"
                className="inline-flex h-11 items-center justify-center rounded-lg border border-white/25 bg-white/10 px-5 text-sm font-medium text-white hover:bg-white/15 transition-colors whitespace-nowrap"
              >
                Contact ShriNivesh
              </Link>
            </div>
          </div>
        </PageContainer>
      </section>
    </div>
  );
}
