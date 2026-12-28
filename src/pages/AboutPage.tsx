import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Mail,
  MapPin,
  MessageCircle,
  MinusCircle,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import { Breadcrumb, Button, PageContainer } from '@/components/ui';
import { SITE_CONFIG } from '@/config/site';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';

const WHATSAPP_NUMBER = SITE_CONFIG.phone.replace(/\D/g, '');
const WHATSAPP_URL = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
  'Hi ShriNivesh, I would like to learn more about investing with you.'
)}`;

const FIRST_CONVERSATION_STEPS = [
  {
    num: '01 · Your goals',
    text: 'What you are investing for and when you expect to need the money.',
  },
  {
    num: '02 · Your starting point',
    text: 'Your existing investments, monthly cash flow, and comfort with market falls.',
  },
  {
    num: '03 · Your next step',
    text: 'Discuss the approach, plan costs, and what you need to understand before investing.',
  },
];

const WHAT_WE_DO = [
  'Help you organize clear financial goals, such as retirement, education, or a home, with realistic timelines.',
  'Provide transparent, NAV-based research tools to compare long-term consistency, drawdowns, and returns.',
  'Offer privacy-first Portfolio X-Ray and rebalancing calculators that run strictly in your browser.',
  'Discuss suitable mutual fund options, SIP vs lumpsum choices, and Regular vs Direct plan differences.',
  'Answer your questions about funds, calculators, and planning steps on WhatsApp in plain language.',
];

const WHAT_WE_DONT_DO = [
  'No stock tips, intraday trading calls, or promises of guaranteed returns.',
  'No pushing new fund offers (NFOs) or products that do not fit your goal and timeline.',
  'No Portfolio Management Services (PMS) and no taking custody of your funds or passwords.',
  'No fabricated metrics — unavailable AUM, expense ratio, or benchmark figures are never guessed.',
];

const QUICK_LINKS = [
  { label: 'Who we are', href: '#who-we-are' },
  { label: 'Philosophy', href: '#philosophy' },
  { label: 'What we do', href: '#what-we-do' },
  { label: 'How we earn', href: '#how-we-earn' },
  { label: 'Details', href: '#business-details' },
];

export function AboutPage() {
  useDocumentTitle(
    'About ShriNivesh',
    'Learn about ShriNivesh’s mission, investment philosophy, services, mutual fund distributor commission disclosure, and verified business details.'
  );

  return (
    <div className="bg-cream">
      {/* Hero section */}
      <section className="border-b border-border-warm bg-surface">
        <PageContainer className="py-10 sm:py-14 lg:py-16 space-y-6">
          <Breadcrumb items={[{ label: 'Home', to: '/' }, { label: 'About ShriNivesh' }]} />

          <div className="max-w-3xl space-y-4">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-gold-ink">
              About ShriNivesh
            </p>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight text-ink leading-[1.12]">
              Mutual fund investing, grounded in clarity and discipline.
            </h1>
            <p className="text-base sm:text-lg leading-relaxed text-muted-strong max-w-2xl">
              ShriNivesh helps Indian investors research mutual funds clearly, plan around real life goals, and make calm, informed decisions without noise or jargon.
            </p>
          </div>
        </PageContainer>
      </section>

      <PageContainer className="py-10 sm:py-14 lg:py-16 space-y-10 sm:space-y-12">
        {/* Top split intro card */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-border-warm bg-surface p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-gold-ink">
                Our Mission
              </p>
              <h2 className="font-display text-2xl font-semibold tracking-tight text-ink">
                Clear answers, without the jargon.
              </h2>
              <p className="text-sm sm:text-[15px] leading-relaxed text-muted-strong">
                Whether you are exploring your first SIP, comparing fund houses, or reviewing an existing mutual fund portfolio, ShriNivesh gives you straight numbers and honest conversations on your next step.
              </p>
            </div>

            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-3">
                <a
                  href={WHATSAPP_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-forest px-4 text-sm font-semibold text-white hover:bg-forest-hover transition-colors"
                >
                  <MessageCircle className="h-4 w-4 text-gold" aria-hidden="true" />
                  <span>Start a conversation</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
                <Link to="/invest">
                  <Button variant="secondary" size="sm" className="h-10 px-4">
                    Start Investing
                  </Button>
                </Link>
              </div>
              <p className="text-xs text-muted">
                WhatsApp opens a draft message. You choose when to send it.
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-border-warm bg-cream-subtle p-6 sm:p-8 space-y-5">
            <h2 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-ink">
              Your first conversation
            </h2>
            <ol className="space-y-4">
              {FIRST_CONVERSATION_STEPS.map((item) => (
                <li
                  key={item.num}
                  className="border-b border-border-warm/80 pb-4 last:border-b-0 last:pb-0"
                >
                  <p className="text-sm font-semibold text-forest">{item.num}</p>
                  <p className="mt-1 text-sm leading-relaxed text-muted-strong">{item.text}</p>
                </li>
              ))}
            </ol>
            <Link
              to="/how-we-work"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-forest hover:underline underline-offset-4"
            >
              <span>See how we work</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </section>

        {/* Quick anchor navigation */}
        <nav
          aria-label="About sections"
          className="flex flex-wrap items-center gap-x-6 gap-y-2 border-y border-border-warm py-3.5 text-sm"
        >
          {QUICK_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="font-medium text-muted-strong hover:text-forest transition-colors"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Main 2-column content + sticky registration sidebar */}
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_320px] xl:gap-12">
          <div className="space-y-10">
            {/* Who we are */}
            <section id="who-we-are" className="scroll-mt-24 space-y-3">
              <h2 className="font-display text-2xl font-semibold tracking-tight text-ink">
                Who we are
              </h2>
              <div className="space-y-3 text-sm sm:text-[15px] leading-relaxed text-muted-strong">
                <p>
                  <strong className="font-semibold text-ink">{SITE_CONFIG.name}</strong> is an Indian mutual fund research platform and mutual fund distribution practice based in {SITE_CONFIG.location}.
                </p>
                <p>
                  We built ShriNivesh to bring together clean historical NAV research, practical goal-planning calculators, and browser-local portfolio diagnostics — all free to explore without forced sign-ups or hidden paywalls.
                </p>
                <p className="rounded-lg border border-border-warm bg-surface p-4 text-xs sm:text-sm text-muted-strong">
                  <strong className="font-semibold text-ink">Registration details:</strong>{' '}
                  {SITE_CONFIG.name} is operated by <strong className="font-semibold text-ink">{SITE_CONFIG.distributorName}</strong>, an {SITE_CONFIG.distributorRole} (<strong className="font-semibold text-ink tabular-nums">{SITE_CONFIG.arn}</strong>) and {SITE_CONFIG.certification}.
                </p>
              </div>
            </section>

            {/* Philosophy & research approach */}
            <section id="philosophy" className="scroll-mt-24 space-y-4">
              <h2 className="font-display text-2xl font-semibold tracking-tight text-ink">
                Investment philosophy &amp; research approach
              </h2>
              <p className="text-sm sm:text-[15px] leading-relaxed text-muted-strong">
                Every research view, calculator, and portfolio diagnostic on ShriNivesh follows one rule: clearly separate verifiable historical facts from forward-looking planning assumptions.
              </p>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-border-warm bg-surface p-5 space-y-1.5">
                  <h3 className="text-sm font-semibold text-ink">Facts vs. assumptions</h3>
                  <p className="text-xs sm:text-sm leading-relaxed text-muted-strong">
                    Official historical NAVs power trailing returns, rolling windows, and SIP/SWP backtests. Planning calculators rely strictly on rates and horizons you enter.
                  </p>
                </div>
                <div className="rounded-xl border border-border-warm bg-surface p-5 space-y-1.5">
                  <h3 className="text-sm font-semibold text-ink">No fabricated metrics</h3>
                  <p className="text-xs sm:text-sm leading-relaxed text-muted-strong">
                    When verified figures such as expense ratios, AUM, or official benchmark indices are unavailable, ShriNivesh states so honestly instead of estimating or guessing.
                  </p>
                </div>
                <div className="rounded-xl border border-border-warm bg-surface p-5 space-y-1.5">
                  <h3 className="text-sm font-semibold text-ink">Process over predictions</h3>
                  <p className="text-xs sm:text-sm leading-relaxed text-muted-strong">
                    Instead of chasing recent top performers, our tools highlight consistency across rolling periods, historical drawdowns, and recovery timelines.
                  </p>
                </div>
                <div className="rounded-xl border border-border-warm bg-surface p-5 space-y-1.5">
                  <h3 className="text-sm font-semibold text-ink">Privacy by design</h3>
                  <p className="text-xs sm:text-sm leading-relaxed text-muted-strong">
                    Uploaded portfolio CSV/XLSX statements and manual Portfolio X-Ray inputs stay strictly in your browser memory with zero server storage.
                  </p>
                </div>
              </div>
            </section>

            {/* What we do / What we don't do */}
            <section id="what-we-do" className="scroll-mt-24 space-y-5">
              <h2 className="font-display text-2xl font-semibold tracking-tight text-ink">
                What we do — and what we don’t
              </h2>

              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <div className="rounded-xl border border-border-warm bg-surface p-6 space-y-4">
                  <div className="flex items-center gap-2 text-forest">
                    <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                    <h3 className="text-base font-semibold text-ink">What we do</h3>
                  </div>
                  <ul className="space-y-3">
                    {WHAT_WE_DO.map((item) => (
                      <li
                        key={item}
                        className="flex items-start gap-2.5 text-sm leading-relaxed text-muted-strong"
                      >
                        <CheckCircle2
                          className="h-4 w-4 text-positive shrink-0 mt-1"
                          aria-hidden="true"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-xl border border-border-warm bg-cream-subtle p-6 space-y-4">
                  <div className="flex items-center gap-2 text-ink">
                    <MinusCircle className="h-5 w-5 text-muted-strong" aria-hidden="true" />
                    <h3 className="text-base font-semibold text-ink">What we don’t do</h3>
                  </div>
                  <ul className="space-y-3">
                    {WHAT_WE_DONT_DO.map((item) => (
                      <li
                        key={item}
                        className="flex items-start gap-2.5 text-sm leading-relaxed text-muted-strong"
                      >
                        <MinusCircle
                          className="h-4 w-4 text-muted shrink-0 mt-1"
                          aria-hidden="true"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </section>

            {/* How we are paid */}
            <section
              id="how-we-earn"
              className="scroll-mt-24 rounded-xl border border-border-warm bg-surface p-6 sm:p-8 space-y-4"
            >
              <h2 className="font-display text-2xl font-semibold tracking-tight text-ink">
                How our mutual fund distribution business earns commission
              </h2>
              <div className="space-y-3 text-sm sm:text-[15px] leading-relaxed text-muted-strong">
                <p>
                  For investments placed in <strong className="font-semibold text-ink">Regular plans</strong> through a mutual fund distribution relationship, the mutual fund company (AMC) pays a trail commission to the distributor. That commission is already built into the scheme’s ongoing expense ratio, so you do not pay a separate fee directly to us. You can ask for the applicable commission details for any scheme at any time.
                </p>
                <p>
                  Investors can also choose <strong className="font-semibold text-ink">Direct plans</strong> directly from mutual fund houses or transaction platforms. Direct plans carry lower expense ratios and do not include distributor support. Our research tools let you view both Direct and Regular plans where NAV histories are published.
                </p>
                <p className="font-medium text-ink">
                  ShriNivesh is not a SEBI-registered Investment Adviser.
                </p>
                <p>
                  <Link
                    to="/disclosures"
                    className="inline-flex items-center gap-1 font-semibold text-forest hover:underline underline-offset-4"
                  >
                    <span>Read full disclosures &amp; privacy policy</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </p>
              </div>
            </section>
          </div>

          {/* Right sidebar: Registration & business details + Contact CTA */}
          <aside id="business-details" className="scroll-mt-24 space-y-5 lg:sticky lg:top-24 lg:self-start">
            <div className="rounded-xl border border-border-warm bg-surface p-6 space-y-4">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-forest" aria-hidden="true" />
                <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-ink">
                  Registration &amp; Details
                </h2>
              </div>

              <dl className="divide-y divide-border-warm text-sm">
                <div className="py-3 first:pt-0">
                  <dt className="text-xs text-muted">Business Name</dt>
                  <dd className="mt-0.5 font-medium text-ink">{SITE_CONFIG.name}</dd>
                </div>
                <div className="py-3">
                  <dt className="text-xs text-muted">Distributor Name</dt>
                  <dd className="mt-0.5 font-medium text-ink">{SITE_CONFIG.distributorName}</dd>
                </div>
                <div className="py-3">
                  <dt className="text-xs text-muted">Role</dt>
                  <dd className="mt-0.5 font-medium text-ink">
                    {SITE_CONFIG.distributorRole}
                  </dd>
                </div>
                <div className="py-3">
                  <dt className="text-xs text-muted">Certification</dt>
                  <dd className="mt-0.5 font-medium text-ink">{SITE_CONFIG.certification}</dd>
                </div>
                <div className="py-3">
                  <dt className="text-xs text-muted">AMFI ARN Status</dt>
                  <dd className="mt-0.5 font-semibold text-forest tabular-nums">
                    {SITE_CONFIG.arn}
                  </dd>
                </div>
                <div className="py-3">
                  <dt className="text-xs text-muted flex items-center gap-1">
                    <MapPin className="h-3 w-3" aria-hidden="true" />
                    <span>Location</span>
                  </dt>
                  <dd className="mt-0.5 text-ink">{SITE_CONFIG.location}</dd>
                </div>
                <div className="py-3">
                  <dt className="text-xs text-muted flex items-center gap-1">
                    <Phone className="h-3 w-3" aria-hidden="true" />
                    <span>Phone / WhatsApp</span>
                  </dt>
                  <dd className="mt-0.5 tabular-nums">
                    <a
                      href={WHATSAPP_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium text-forest hover:underline"
                    >
                      {SITE_CONFIG.phone}
                    </a>
                  </dd>
                </div>
                <div className="py-3 last:pb-0">
                  <dt className="text-xs text-muted flex items-center gap-1">
                    <Mail className="h-3 w-3" aria-hidden="true" />
                    <span>Email</span>
                  </dt>
                  <dd className="mt-0.5">
                    <a
                      href={`mailto:${SITE_CONFIG.email}`}
                      className="font-medium text-forest hover:underline break-all"
                    >
                      {SITE_CONFIG.email}
                    </a>
                  </dd>
                </div>
              </dl>
            </div>

            <div className="rounded-xl bg-forest p-6 text-white space-y-4">
              <div className="space-y-1.5">
                <h2 className="font-display text-xl font-semibold text-white">Talk to us</h2>
                <p className="text-sm leading-relaxed text-[#d3e2dc]">
                  Questions about a mutual fund, calculator, or your goal? Message us directly on WhatsApp.
                </p>
              </div>
              <div className="flex flex-col gap-2.5">
                <a
                  href={WHATSAPP_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-gold px-4 text-sm font-semibold text-forest hover:bg-[#d8b46e] transition-colors"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  <span>WhatsApp</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
                <Link
                  to="/invest"
                  className="inline-flex h-10 w-full items-center justify-center rounded-lg border border-white/25 bg-white/10 px-4 text-sm font-medium text-white hover:bg-white/20 transition-colors"
                >
                  Start Investing
                </Link>
              </div>
            </div>
          </aside>
        </div>
      </PageContainer>
    </div>
  );
}
