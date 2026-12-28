import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Compass,
  MessageCircle,
  RefreshCw,
  Target,
} from 'lucide-react';
import { Breadcrumb, Button, PageContainer } from '@/components/ui';
import { SITE_CONFIG } from '@/config/site';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';

const WHATSAPP_NUMBER = SITE_CONFIG.phone.replace(/\D/g, '');
const WHATSAPP_URL = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
  'Hi ShriNivesh, I would like to understand how your investment process works.'
)}`;

interface JourneyStage {
  step: string;
  title: string;
  summary: string;
  description: string;
  details: string[];
  toolLabel: string;
  toolTo: string;
  icon: typeof Target;
}

const JOURNEY_STAGES: JourneyStage[] = [
  {
    step: '01',
    title: 'Start With Your Goals',
    summary: 'Understand your financial goals, investment timeline, and risk comfort.',
    description:
      'Good investing begins before looking at a single fund name. We start with what the money is for, when you expect to need it, and how comfortable you are with market ups and downs.',
    details: [
      'Clarify each goal — retirement, education, home purchase, or long-term wealth building.',
      'Set realistic timelines and review what you can comfortably invest each month.',
      'Align expectations with how equity, hybrid, and debt categories behave in real markets.',
    ],
    toolLabel: 'Try the Wealth & Goal Calculator',
    toolTo: '/calculators/wealth-calculator',
    icon: Target,
  },
  {
    step: '02',
    title: 'Build a Considered Plan',
    summary: 'Review existing investments, discuss suitable mutual fund options, costs, and investment approach.',
    description:
      'With your starting point clear, we look at what you already own and discuss a disciplined, goal-matched approach built around verifiable historical data rather than short-term trends.',
    details: [
      'Review existing mutual fund investments for concentration, category mix, and historical drawdowns.',
      'Discuss suitable mutual fund options using long-term consistency, risk behaviour, and plan costs.',
      'Decide between SIP, lumpsum, or staggered investing that fits your regular cash flow.',
    ],
    toolLabel: 'Open Portfolio X-Ray',
    toolTo: '/portfolio-xray',
    icon: Compass,
  },
  {
    step: '03',
    title: 'Review as Life Changes',
    summary: 'Track progress and revisit the investment plan as goals and circumstances change.',
    description:
      'A plan only stays useful when it adapts with you. Instead of reacting to daily headlines, we focus on calm periodic check-ins that keep your portfolio aligned to your timeline.',
    details: [
      'Monitor goal progress and rebalance when market movements drift your asset mix.',
      'Adjust contributions or risk level as income, family responsibilities, or horizons shift.',
      'Get plain-language answers whenever you have questions about your funds or next step.',
    ],
    toolLabel: 'Explore Portfolio Rebalancing',
    toolTo: '/calculators/rebalancing',
    icon: RefreshCw,
  },
];

const FIRST_CONVERSATION_ITEMS = [
  {
    title: 'Keep it simple',
    description: 'You do not need a perfect spreadsheet to begin. A rough idea of your goals and timeline is enough.',
  },
  {
    title: 'No pressure, no jargon',
    description: 'We explain options, plan costs (Direct vs Regular), and trade-offs in plain language before you decide.',
  },
  {
    title: 'Transparent starting step',
    description: 'Share your preferences through the guided checklist or send a quick WhatsApp draft when you are ready.',
  },
];

export function HowWeWorkPage() {
  useDocumentTitle(
    'How We Work | ShriNivesh',
    'See ShriNivesh’s three-stage mutual fund journey: start with your goals, build a considered plan, and review as life changes.'
  );

  return (
    <div className="bg-cream">
      {/* Hero section */}
      <section className="border-b border-border-warm bg-surface">
        <PageContainer className="py-10 sm:py-14 lg:py-16 space-y-6">
          <Breadcrumb items={[{ label: 'Home', to: '/' }, { label: 'How We Work' }]} />

          <div className="max-w-3xl space-y-4">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-gold-ink">
              How We Work
            </p>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight text-ink leading-[1.12]">
              A plan you understand. Support along the way.
            </h1>
            <p className="text-base sm:text-lg leading-relaxed text-muted-strong max-w-2xl">
              ShriNivesh brings structured mutual fund research, clear numbers, and calm reviews to the financial goals that matter most to you.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link to="/invest">
              <Button variant="primary" size="lg" className="gap-2">
                <span>Start with your goal</span>
                <ArrowRight className="h-4 w-4 text-gold" aria-hidden="true" />
              </Button>
            </Link>
            <a
              href={WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-border-warm bg-cream-subtle px-5 text-sm font-semibold text-ink hover:border-forest/40 hover:bg-cream transition-colors"
            >
              <MessageCircle className="h-4 w-4 text-forest" aria-hidden="true" />
              <span>Chat on WhatsApp</span>
            </a>
          </div>
          <p className="text-xs text-muted">
            WhatsApp opens a pre-filled draft. You choose if and when to send it.
          </p>
        </PageContainer>
      </section>

      {/* Three-stage journey overview */}
      <PageContainer className="py-12 sm:py-16 lg:py-20 space-y-12 sm:space-y-16">
        <div className="space-y-3 max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-gold-ink">
            Three-Stage Journey
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-ink">
            From first conversation to ongoing reviews
          </h2>
          <p className="text-sm sm:text-base text-muted-strong leading-relaxed">
            Every investor follows the same steady rhythm — clear goals first, evidence-based decisions second, and thoughtful reviews over time.
          </p>
        </div>

        {/* Detailed numbered step cards */}
        <ol className="space-y-6">
          {JOURNEY_STAGES.map((stage) => {
            const Icon = stage.icon;
            return (
              <li
                key={stage.step}
                className="rounded-xl border border-border-warm bg-surface p-6 sm:p-8 lg:p-10 transition-colors hover:border-forest/30"
              >
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-[180px_minmax(0,1fr)] lg:gap-10">
                  {/* Number column */}
                  <div className="flex items-start justify-between lg:flex-col lg:justify-start lg:gap-4">
                    <span className="font-display text-4xl sm:text-5xl font-semibold tracking-tight text-gold tabular-nums leading-none">
                      {stage.step}
                    </span>
                    <div className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-border-warm bg-cream-subtle text-forest">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                  </div>

                  {/* Content column */}
                  <div className="space-y-4">
                    <div>
                      <h3 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-ink">
                        {stage.step} – {stage.title}
                      </h3>
                      <p className="mt-1.5 text-sm sm:text-base font-medium text-forest">
                        {stage.summary}
                      </p>
                    </div>

                    <p className="text-sm sm:text-[15px] leading-relaxed text-muted-strong max-w-3xl">
                      {stage.description}
                    </p>

                    <ul className="grid grid-cols-1 gap-2.5 pt-2 sm:grid-cols-3 sm:gap-4 border-t border-border-warm">
                      {stage.details.map((point) => (
                        <li
                          key={point}
                          className="flex items-start gap-2.5 text-xs sm:text-[13px] leading-relaxed text-muted-strong"
                        >
                          <CheckCircle2
                            className="h-4 w-4 text-positive shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>

                    <div className="pt-2">
                      <Link
                        to={stage.toolTo}
                        className="inline-flex items-center gap-1.5 text-sm font-semibold text-forest hover:underline underline-offset-4"
                      >
                        <BarChart3 className="h-4 w-4" aria-hidden="true" />
                        <span>{stage.toolLabel}</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>

        {/* What to expect */}
        <section className="rounded-xl border border-border-warm bg-cream-subtle p-6 sm:p-8 space-y-6">
          <div className="space-y-1.5 max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-gold-ink">
              What to Expect
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-ink">
              Before you decide on any next step
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {FIRST_CONVERSATION_ITEMS.map((item) => (
              <div
                key={item.title}
                className="rounded-lg border border-border-warm bg-surface p-5 space-y-1.5"
              >
                <h3 className="text-sm font-semibold text-ink">{item.title}</h3>
                <p className="text-xs sm:text-sm leading-relaxed text-muted-strong">
                  {item.description}
                </p>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-border-warm pt-4 text-sm">
            <Link
              to="/about"
              className="inline-flex items-center gap-1 font-medium text-forest hover:underline underline-offset-4"
            >
              <span>About ShriNivesh &amp; how we are paid</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
            <Link
              to="/disclosures"
              className="inline-flex items-center gap-1 font-medium text-muted-strong hover:text-forest hover:underline underline-offset-4"
            >
              <span>Read disclosures &amp; privacy</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </section>

        {/* Bottom forest CTA card */}
        <section className="rounded-2xl bg-forest px-6 py-8 sm:px-10 sm:py-12 text-white">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-xl space-y-2.5">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-gold">
                Your next step, at your pace
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-white">
                Ready to share your goals?
              </h2>
              <p className="text-sm sm:text-[15px] leading-relaxed text-[#d3e2dc]">
                Complete our guided 3-step onboarding checklist to prepare a clear summary of your goals, timeline, and investment preferences — or start a conversation directly on WhatsApp.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link
                to="/invest"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-gold px-5 text-sm font-semibold text-forest hover:bg-[#d8b46e] transition-colors whitespace-nowrap"
              >
                <span>Start Investing</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <a
                href={WHATSAPP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-white/25 bg-white/10 px-5 text-sm font-semibold text-white hover:bg-white/20 transition-colors whitespace-nowrap"
              >
                <MessageCircle className="h-4 w-4 text-gold" aria-hidden="true" />
                <span>WhatsApp us</span>
              </a>
            </div>
          </div>

          <p className="mt-6 border-t border-white/15 pt-4 text-xs leading-relaxed text-[#b9cdc6]">
            {SITE_CONFIG.riskDisclaimer} ShriNivesh does not promise or guarantee returns.
          </p>
        </section>
      </PageContainer>
    </div>
  );
}
