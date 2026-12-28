import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  Compass,
  Copy,
  FileText,
  GraduationCap,
  Home,
  MessageCircle,
  Pencil,
  Percent,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  type LucideIcon,
} from 'lucide-react';
import { Breadcrumb, Button, Input, PageContainer, SectionHeading } from '@/components/ui';
import { SITE_CONFIG } from '@/config/site';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { cn } from '@/utils/cn';
import {
  EXPERIENCE_OPTIONS,
  INITIAL_INVEST_STATE,
  INVEST_GOALS,
  INVEST_MODES,
  INVEST_TIMELINES,
  LUMPSUM_PRESETS,
  RISK_COMFORT_OPTIONS,
  SIP_PRESETS,
  buildInvestSummaryItems,
  buildInvestWhatsAppMessage,
  buildInvestWhatsAppUrl,
  formatRupeeAmount,
  validateStep1,
  validateStep2,
  type InvestGoalId,
  type InvestOnboardingState,
  type InvestStep,
} from '@/utils/investOnboarding';

const GOAL_ICONS: Record<InvestGoalId, LucideIcon> = {
  retirement: CalendarClock,
  'buying-home': Home,
  'child-future': GraduationCap,
  'growing-wealth': TrendingUp,
  'saving-tax': Percent,
  'something-else': Sparkles,
};

const STEPS: { step: InvestStep; label: string; shortLabel: string; mobileLabel: string }[] = [
  { step: 1, label: '1. Your Goal', shortLabel: 'Your Goal', mobileLabel: 'Goal' },
  { step: 2, label: '2. How to Invest', shortLabel: 'How to Invest', mobileLabel: 'Invest' },
  { step: 3, label: '3. Review & Next Step', shortLabel: 'Review & Next Step', mobileLabel: 'Review' },
];

const NEXT_STEPS = [
  {
    number: '01',
    title: 'Share your starting point',
    description:
      'Review your summary and open the pre-filled WhatsApp message draft only when you feel ready. Nothing is sent automatically.',
  },
  {
    number: '02',
    title: 'Talk through the details',
    description:
      'We discuss your timeline, existing mutual fund investments, cash-flow comfort, and questions calmly over WhatsApp or phone.',
  },
  {
    number: '03',
    title: 'Decide at your own pace',
    description:
      'Understand scheme choices, plan types, and risks before taking any action. There is zero obligation to proceed immediately.',
  },
] as const;

const ASSIST_ITEMS = [
  {
    icon: Compass,
    title: 'Goal-first conversations',
    description:
      'Start from your real-life milestone and time horizon instead of chasing recent top-performing charts.',
    linkTo: '/calculators/wealth-calculator',
    linkLabel: 'Try Wealth & Goal Calculator',
  },
  {
    icon: FileText,
    title: 'Transparent NAV research',
    description:
      'Explore live AMFI schemes, category comparisons, rolling returns, and historical drawdowns openly.',
    linkTo: '/research',
    linkLabel: 'Open Research Suite',
  },
  {
    icon: RefreshCw,
    title: 'Existing portfolio review',
    description:
      'Already holding multiple funds? Review asset mix, AMC overlap, and historical risk right in your browser.',
    linkTo: '/portfolio-xray',
    linkLabel: 'Open Portfolio X-Ray',
  },
  {
    icon: ShieldCheck,
    title: 'Clear distributor disclosures',
    description:
      'Understand Regular vs Direct plan structures, market risks, and our verification disclosures upfront.',
    linkTo: '/disclosures',
    linkLabel: 'Read Disclosures',
  },
] as const;

const INVEST_FAQS = [
  {
    id: 'invest-faq-auto-send',
    question: 'Does clicking the WhatsApp button send my details automatically?',
    answer:
      'No. The button only opens WhatsApp with a pre-filled message draft containing the answers you reviewed on this page. You can edit any line and choose whether to press send.',
  },
  {
    id: 'invest-faq-recommendation',
    question: 'Does completing these 3 steps create a personalised fund recommendation?',
    answer:
      'No. These answers simply capture your starting context so our conversation is relevant. Actual mutual fund selection requires discussing your complete financial picture, liquidity needs, tax bracket, and existing holdings.',
  },
  {
    id: 'invest-faq-existing',
    question: 'Can I reach out if I already have mutual fund investments?',
    answer:
      'Yes. Select "Already investing" on Step 2 and mention what you would like to review in the optional notes box. You can also explore Portfolio X-Ray beforehand.',
  },
  {
    id: 'invest-faq-returns',
    question: 'Are returns guaranteed when investing through mutual funds?',
    answer:
      'No. Mutual fund investments are subject to market risks, and NAVs fluctuate with underlying equity, debt, or commodity markets. Past performance does not guarantee future results.',
  },
  {
    id: 'invest-faq-fees',
    question: 'How should I understand Regular vs Direct plans and distributor commission?',
    answer:
      'Regular and Direct plans share the exact same underlying portfolio. Regular plans include distributor commission inside the scheme expense ratio for ongoing service and support, while Direct plans exclude distributor commission. Please check our Disclosures page for full details.',
  },
] as const;

export function InvestPage() {
  useDocumentTitle(
    'Start Investing — ShriNivesh',
    'Start your mutual fund journey in three simple steps. Share your goal, timeline, and investment preferences, then connect with ShriNivesh on WhatsApp at your pace.'
  );

  const [step, setStep] = useState<InvestStep>(1);
  const [state, setState] = useState<InvestOnboardingState>(INITIAL_INVEST_STATE);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showDraftPreview, setShowDraftPreview] = useState(true);
  const [copied, setCopied] = useState(false);
  const [openFaqId, setOpenFaqId] = useState<string>(INVEST_FAQS[0].id);
  const cardTopRef = useRef<HTMLDivElement>(null);

  const scrollToCard = () => {
    window.setTimeout(() => {
      cardTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 30);
  };

  const updateField = <K extends keyof InvestOnboardingState>(
    key: K,
    value: InvestOnboardingState[K]
  ) => {
    setState((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const goToStep = (target: InvestStep) => {
    setErrors({});
    setStep(target);
    scrollToCard();
  };

  const handleNextFromStep1 = () => {
    const nextErrors = validateStep1(state);
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }
    goToStep(2);
  };

  const handleNextFromStep2 = () => {
    const nextErrors = validateStep2(state);
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }
    goToStep(3);
  };

  const handleStepHeaderClick = (target: InvestStep) => {
    if (target < step) {
      goToStep(target);
      return;
    }
    if (target === 2 && step === 1) {
      handleNextFromStep1();
    } else if (target === 3) {
      const e1 = validateStep1(state);
      if (Object.keys(e1).length > 0) {
        setErrors(e1);
        setStep(1);
        return;
      }
      handleNextFromStep2();
    }
  };

  const handleReset = () => {
    setState(INITIAL_INVEST_STATE);
    setErrors({});
    setCopied(false);
    goToStep(1);
  };

  const summaryItems = useMemo(() => buildInvestSummaryItems(state), [state]);
  const whatsappMessage = useMemo(() => buildInvestWhatsAppMessage(state), [state]);
  const whatsappUrl = useMemo(() => buildInvestWhatsAppUrl(state), [state]);

  const handleCopyMessage = async () => {
    try {
      await navigator.clipboard.writeText(whatsappMessage);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      setCopied(false);
    }
  };

  const progressPct = step === 1 ? 33.33 : step === 2 ? 66.66 : 100;
  const activeStepTitle =
    step === 1
      ? 'Step 1 of 3: Your Goal'
      : step === 2
        ? 'Step 2 of 3: How to Invest'
        : 'Step 3 of 3: Review & Next Step';

  return (
    <div className="space-y-14 lg:space-y-20 pb-8">
      {/* Intro & Interactive 3-Step Onboarding */}
      <section className="pt-6 sm:pt-8 lg:pt-10">
        <PageContainer className="space-y-6">
          <Breadcrumb items={[{ label: 'Home', to: '/' }, { label: 'Start Investing' }]} />

          <div className="max-w-3xl space-y-2.5">
            <p className="text-xs font-medium tracking-wide text-gold-ink">
              Start Investing · Guided Onboarding
            </p>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-ink leading-[1.12]">
              Start with your goal
            </h1>
            <p className="text-sm sm:text-base leading-relaxed text-muted-strong">
              Choose your goal, timeline, and preferred way to invest. Review your choices, then open a pre-filled WhatsApp conversation with {SITE_CONFIG.name} whenever you are ready.
            </p>
          </div>

          <div
            ref={cardTopRef}
            className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start scroll-mt-24"
          >
            {/* Left Main Interactive Stepper Card */}
            <div className="lg:col-span-8 rounded-2xl border border-border-warm bg-surface overflow-hidden">
              {/* Progress Indicator */}
              <div className="border-b border-border-warm bg-cream-subtle px-5 py-4 sm:px-7 sm:py-5 space-y-3.5">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs font-semibold text-forest">{activeStepTitle}</p>
                  <span className="text-xs font-medium text-muted tabular-nums">
                    {Math.round(progressPct)}% complete
                  </span>
                </div>

                <div
                  className="h-1.5 w-full overflow-hidden rounded-full bg-border-warm"
                  role="progressbar"
                  aria-valuenow={step}
                  aria-valuemin={1}
                  aria-valuemax={3}
                  aria-label="Onboarding progress"
                >
                  <div
                    className="h-full rounded-full bg-forest transition-all duration-300"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>

                <nav aria-label="Onboarding steps" className="grid grid-cols-3 gap-2">
                  {STEPS.map((item) => {
                    const isCompleted = step > item.step;
                    const isCurrent = step === item.step;
                    return (
                      <button
                        key={item.step}
                        type="button"
                        onClick={() => handleStepHeaderClick(item.step)}
                        aria-current={isCurrent ? 'step' : undefined}
                        className={cn(
                          'flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-xs font-medium transition-colors cursor-pointer sm:px-3',
                          isCurrent
                            ? 'border-forest bg-surface text-forest shadow-xs'
                            : isCompleted
                              ? 'border-forest/30 bg-forest/5 text-forest hover:bg-forest/10'
                              : 'border-transparent bg-transparent text-muted hover:text-ink'
                        )}
                      >
                        <span
                          className={cn(
                            'flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold',
                            isCurrent
                              ? 'bg-forest text-white'
                              : isCompleted
                                ? 'bg-forest/15 text-forest'
                                : 'bg-border-warm text-muted-strong'
                          )}
                        >
                          {isCompleted ? <Check className="h-3 w-3" aria-hidden="true" /> : item.step}
                        </span>
                        <span className="sm:hidden">{item.mobileLabel}</span>
                        <span className="hidden sm:inline truncate">{item.shortLabel}</span>
                      </button>
                    );
                  })}
                </nav>
              </div>

              {/* Step Content */}
              <div className="p-5 sm:p-7 lg:p-8">
                {/* STAGE 1: YOUR GOAL */}
                {step === 1 ? (
                  <div className="space-y-7">
                    <div className="space-y-4">
                      <div>
                        <h2 className="text-xl font-bold tracking-tight text-ink">
                          What are you investing for?
                        </h2>
                        <p className="mt-1 text-sm text-muted-strong">
                          Choose the goal you would like to discuss first.
                        </p>
                      </div>

                      <div
                        role="radiogroup"
                        aria-label="Primary investment goal"
                        className="grid grid-cols-1 gap-3 sm:grid-cols-2"
                      >
                        {INVEST_GOALS.map((goal) => {
                          const Icon = GOAL_ICONS[goal.id];
                          const selected = state.goal === goal.id;
                          return (
                            <button
                              key={goal.id}
                              type="button"
                              role="radio"
                              aria-checked={selected}
                              onClick={() => updateField('goal', goal.id)}
                              className={cn(
                                'group relative flex items-start gap-3 rounded-xl border p-3.5 text-left transition-colors cursor-pointer',
                                selected
                                  ? 'border-forest bg-forest/5 ring-1 ring-forest'
                                  : 'border-border-warm bg-surface hover:border-forest/40 hover:bg-cream-subtle'
                              )}
                            >
                              <span
                                className={cn(
                                  'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors',
                                  selected
                                    ? 'bg-forest text-white'
                                    : 'bg-cream text-forest group-hover:bg-forest/10'
                                )}
                              >
                                <Icon className="h-4 w-4" aria-hidden="true" />
                              </span>
                              <div className="min-w-0 flex-1 pr-5">
                                <span className="block text-sm font-semibold text-ink">
                                  {goal.label}
                                </span>
                                <span className="mt-0.5 block text-xs leading-relaxed text-muted-strong">
                                  {goal.description}
                                </span>
                              </div>
                              {selected ? (
                                <CheckCircle2
                                  className="absolute right-3.5 top-3.5 h-4 w-4 text-forest"
                                  aria-hidden="true"
                                />
                              ) : null}
                            </button>
                          );
                        })}
                      </div>

                      {errors.goal ? (
                        <p role="alert" className="text-xs font-medium text-negative">
                          {errors.goal}
                        </p>
                      ) : null}

                      {state.goal === 'something-else' ? (
                        <div className="pt-1">
                          <Input
                            label="Describe your goal briefly"
                            placeholder="e.g. Build an emergency reserve, sabbatical fund, or review existing SIPs"
                            value={state.customGoal}
                            onChange={(e) => updateField('customGoal', e.target.value)}
                            error={errors.customGoal}
                          />
                        </div>
                      ) : null}
                    </div>

                    <div className="space-y-3 border-t border-border-warm pt-6">
                      <div>
                        <h3 className="text-base font-semibold text-ink">
                          What is your approximate timeline?
                        </h3>
                        <p className="mt-0.5 text-xs text-muted">
                          Helps frame which broad categories are appropriate to discuss.
                        </p>
                      </div>

                      <div
                        role="radiogroup"
                        aria-label="Investment timeline"
                        className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 lg:grid-cols-5"
                      >
                        {INVEST_TIMELINES.map((item) => {
                          const selected = state.timeline === item.id;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              role="radio"
                              aria-checked={selected}
                              onClick={() => updateField('timeline', item.id)}
                              className={cn(
                                'rounded-xl border px-3 py-3 text-left transition-colors cursor-pointer',
                                selected
                                  ? 'border-forest bg-forest/5 ring-1 ring-forest'
                                  : 'border-border-warm bg-surface hover:border-forest/40 hover:bg-cream-subtle'
                              )}
                            >
                              <span className="block text-sm font-semibold text-ink">
                                {item.label}
                              </span>
                              <span className="mt-0.5 block text-[11px] leading-snug text-muted">
                                {item.description}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      {errors.timeline ? (
                        <p role="alert" className="text-xs font-medium text-negative">
                          {errors.timeline}
                        </p>
                      ) : null}
                    </div>

                    <div className="flex items-center justify-end border-t border-border-warm pt-5">
                      <Button variant="primary" size="lg" onClick={handleNextFromStep1}>
                        <span>Continue</span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                ) : null}

                {/* STAGE 2: HOW TO INVEST */}
                {step === 2 ? (
                  <div className="space-y-7">
                    {/* Mode */}
                    <div className="space-y-3.5">
                      <div>
                        <h2 className="text-xl font-bold tracking-tight text-ink">
                          How would you like to invest?
                        </h2>
                        <p className="mt-1 text-sm text-muted-strong">
                          Pick a comfortable starting point — you can always discuss a mix later.
                        </p>
                      </div>

                      <div
                        role="radiogroup"
                        aria-label="Investment mode"
                        className="grid grid-cols-1 gap-3 sm:grid-cols-3"
                      >
                        {INVEST_MODES.map((mode) => {
                          const selected = state.mode === mode.id;
                          return (
                            <button
                              key={mode.id}
                              type="button"
                              role="radio"
                              aria-checked={selected}
                              onClick={() => updateField('mode', mode.id)}
                              className={cn(
                                'relative rounded-xl border p-4 text-left transition-colors cursor-pointer',
                                selected
                                  ? 'border-forest bg-forest/5 ring-1 ring-forest'
                                  : 'border-border-warm bg-surface hover:border-forest/40 hover:bg-cream-subtle'
                              )}
                            >
                              <span className="block pr-5 text-sm font-semibold text-ink">
                                {mode.label}
                              </span>
                              <span className="mt-1 block text-xs leading-relaxed text-muted-strong">
                                {mode.description}
                              </span>
                              {selected ? (
                                <CheckCircle2
                                  className="absolute right-3.5 top-3.5 h-4 w-4 text-forest"
                                  aria-hidden="true"
                                />
                              ) : null}
                            </button>
                          );
                        })}
                      </div>

                      {errors.mode ? (
                        <p role="alert" className="text-xs font-medium text-negative">
                          {errors.mode}
                        </p>
                      ) : null}
                    </div>

                    {/* Amount Inputs */}
                    {state.mode ? (
                      <div className="grid grid-cols-1 gap-5 rounded-xl border border-border-warm bg-cream-subtle p-4 sm:grid-cols-2 sm:p-5">
                        {(state.mode === 'sip' || state.mode === 'both') ? (
                          <div className="space-y-2.5">
                            <Input
                              label="Monthly SIP amount (₹)"
                              inputMode="numeric"
                              placeholder="e.g. 10000"
                              value={state.sipAmount}
                              onChange={(e) => updateField('sipAmount', e.target.value)}
                              error={errors.sipAmount}
                              helperText={
                                formatRupeeAmount(state.sipAmount)
                                  ? `${formatRupeeAmount(state.sipAmount)} per month`
                                  : undefined
                              }
                            />
                            <div className="flex flex-wrap gap-1.5">
                              {SIP_PRESETS.map((amt) => (
                                <button
                                  key={amt}
                                  type="button"
                                  onClick={() => updateField('sipAmount', String(amt))}
                                  className={cn(
                                    'rounded-md border px-2.5 py-1 text-xs font-medium tabular-nums transition-colors cursor-pointer',
                                    state.sipAmount === String(amt)
                                      ? 'border-forest bg-forest text-white'
                                      : 'border-border-warm bg-surface text-muted-strong hover:border-forest/40 hover:text-ink'
                                  )}
                                >
                                  ₹{amt.toLocaleString('en-IN')}
                                </button>
                              ))}
                            </div>
                          </div>
                        ) : null}

                        {(state.mode === 'lumpsum' || state.mode === 'both') ? (
                          <div className="space-y-2.5">
                            <Input
                              label="One-time lumpsum amount (₹)"
                              inputMode="numeric"
                              placeholder="e.g. 100000"
                              value={state.lumpsumAmount}
                              onChange={(e) => updateField('lumpsumAmount', e.target.value)}
                              error={errors.lumpsumAmount}
                              helperText={
                                formatRupeeAmount(state.lumpsumAmount)
                                  ? `${formatRupeeAmount(state.lumpsumAmount)} one-time`
                                  : undefined
                              }
                            />
                            <div className="flex flex-wrap gap-1.5">
                              {LUMPSUM_PRESETS.map((amt) => (
                                <button
                                  key={amt}
                                  type="button"
                                  onClick={() => updateField('lumpsumAmount', String(amt))}
                                  className={cn(
                                    'rounded-md border px-2.5 py-1 text-xs font-medium tabular-nums transition-colors cursor-pointer',
                                    state.lumpsumAmount === String(amt)
                                      ? 'border-forest bg-forest text-white'
                                      : 'border-border-warm bg-surface text-muted-strong hover:border-forest/40 hover:text-ink'
                                  )}
                                >
                                  ₹{amt >= 100000 ? `${amt / 100000}L` : amt.toLocaleString('en-IN')}
                                </button>
                              ))}
                            </div>
                          </div>
                        ) : null}
                      </div>
                    ) : null}

                    {/* Risk Comfort */}
                    <div className="space-y-3 border-t border-border-warm pt-6">
                      <div>
                        <h3 className="text-base font-semibold text-ink">
                          How comfortable are you with market ups and downs?
                        </h3>
                        <p className="mt-0.5 text-xs text-muted">
                          Mutual fund values move with markets. Share your general comfort zone.
                        </p>
                      </div>

                      <div
                        role="radiogroup"
                        aria-label="Risk comfort level"
                        className="grid grid-cols-1 gap-3 sm:grid-cols-2"
                      >
                        {RISK_COMFORT_OPTIONS.map((risk) => {
                          const selected = state.riskComfort === risk.id;
                          return (
                            <button
                              key={risk.id}
                              type="button"
                              role="radio"
                              aria-checked={selected}
                              onClick={() => updateField('riskComfort', risk.id)}
                              className={cn(
                                'relative rounded-xl border p-4 text-left transition-colors cursor-pointer',
                                selected
                                  ? 'border-forest bg-forest/5 ring-1 ring-forest'
                                  : 'border-border-warm bg-surface hover:border-forest/40 hover:bg-cream-subtle'
                              )}
                            >
                              <span className="block pr-5 text-sm font-semibold text-ink">
                                {risk.label}
                              </span>
                              <span className="mt-0.5 block text-xs leading-relaxed text-muted-strong">
                                {risk.description}
                              </span>
                              {selected ? (
                                <CheckCircle2
                                  className="absolute right-3.5 top-3.5 h-4 w-4 text-forest"
                                  aria-hidden="true"
                                />
                              ) : null}
                            </button>
                          );
                        })}
                      </div>

                      {errors.riskComfort ? (
                        <p role="alert" className="text-xs font-medium text-negative">
                          {errors.riskComfort}
                        </p>
                      ) : null}
                    </div>

                    {/* Optional Stage + Name/Notes */}
                    <div className="space-y-4 border-t border-border-warm pt-6">
                      <div>
                        <h3 className="text-base font-semibold text-ink">
                          Where are you starting from?{' '}
                          <span className="text-xs font-normal text-muted">(optional)</span>
                        </h3>
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {EXPERIENCE_OPTIONS.map((opt) => {
                          const selected = state.experience === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() =>
                                updateField('experience', selected ? null : opt.id)
                              }
                              className={cn(
                                'rounded-xl border px-4 py-3 text-left transition-colors cursor-pointer',
                                selected
                                  ? 'border-forest bg-forest/5 ring-1 ring-forest'
                                  : 'border-border-warm bg-surface hover:border-forest/40 hover:bg-cream-subtle'
                              )}
                            >
                              <span className="block text-sm font-semibold text-ink">
                                {opt.label}
                              </span>
                              <span className="mt-0.5 block text-xs text-muted">
                                {opt.description}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <Input
                          label="Your name (optional)"
                          placeholder="e.g. Rohan Sharma"
                          value={state.investorName}
                          onChange={(e) => updateField('investorName', e.target.value)}
                        />
                        <Input
                          label="Anything else to mention? (optional)"
                          placeholder="e.g. Best time to call, existing funds"
                          value={state.notes}
                          onChange={(e) => updateField('notes', e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-warm pt-5">
                      <Button variant="secondary" size="lg" onClick={() => goToStep(1)}>
                        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                        <span>Back</span>
                      </Button>
                      <Button variant="primary" size="lg" onClick={handleNextFromStep2}>
                        <span>Review Choices</span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                ) : null}

                {/* STAGE 3: REVIEW & NEXT STEP */}
                {step === 3 ? (
                  <div className="space-y-6">
                    <div>
                      <h2 className="text-xl font-bold tracking-tight text-ink">
                        Review your starting point
                      </h2>
                      <p className="mt-1 text-sm text-muted-strong">
                        Check your choices below or edit any answer. Nothing is sent until you tap Send inside WhatsApp.
                      </p>
                    </div>

                    {/* Structured Summary */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 border-t border-l border-border-warm rounded-xl overflow-hidden bg-cream-subtle/50">
                      {summaryItems.map((item, idx) => (
                        <div
                          key={item.label}
                          className={cn(
                            'flex items-start justify-between gap-3 border-r border-b border-border-warm px-4 py-3 sm:px-5',
                            summaryItems.length % 2 === 1 && idx === summaryItems.length - 1 && 'sm:col-span-2'
                          )}
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-muted">{item.label}</p>
                            <p className="mt-0.5 text-sm font-semibold text-ink break-words">
                              {item.value}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => goToStep(item.step)}
                            className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-forest hover:bg-forest/10 transition-colors cursor-pointer"
                            aria-label={`Edit ${item.label}`}
                          >
                            <Pencil className="h-3 w-3" aria-hidden="true" />
                            <span>Edit</span>
                          </button>
                        </div>
                      ))}
                    </div>

                    {/* Pre-filled Message Preview */}
                    <div className="rounded-xl border border-border-warm bg-surface overflow-hidden">
                      <button
                        type="button"
                        aria-expanded={showDraftPreview}
                        onClick={() => setShowDraftPreview((prev) => !prev)}
                        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-xs font-semibold text-ink hover:bg-cream-subtle transition-colors cursor-pointer"
                      >
                        <span>Preview pre-filled WhatsApp message draft</span>
                        <ChevronDown
                          className={cn(
                            'h-4 w-4 text-muted transition-transform',
                            showDraftPreview ? 'rotate-180' : ''
                          )}
                          aria-hidden="true"
                        />
                      </button>
                      {showDraftPreview ? (
                        <div className="border-t border-border-warm bg-cream-subtle/60 px-4 py-3.5">
                          <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-ink">
                            {whatsappMessage}
                          </pre>
                        </div>
                      ) : null}
                    </div>

                    {/* Primary WhatsApp CTA */}
                    <div className="rounded-xl border border-forest/25 bg-forest/5 p-5 space-y-4">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="space-y-1">
                          <p className="text-sm font-semibold text-ink">
                            Ready to continue on WhatsApp?
                          </p>
                          <p className="text-xs leading-relaxed text-muted-strong">
                            Opens chat with {SITE_CONFIG.name} ({SITE_CONFIG.phone}) with your summary pre-filled. Messages are never sent automatically.
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <a
                          href={whatsappUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-forest px-5 text-sm font-semibold text-white hover:bg-forest-hover transition-colors whitespace-nowrap"
                        >
                          <MessageCircle className="h-4 w-4 text-gold" aria-hidden="true" />
                          <span>Continue on WhatsApp</span>
                          <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                        </a>

                        <Button variant="secondary" size="md" onClick={handleCopyMessage}>
                          {copied ? (
                            <>
                              <Check className="h-4 w-4 text-positive" aria-hidden="true" />
                              <span>Copied draft</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-4 w-4" aria-hidden="true" />
                              <span>Copy message</span>
                            </>
                          )}
                        </Button>

                        <Link
                          to="/contact"
                          className="text-xs font-medium text-forest underline underline-offset-4 hover:text-forest-hover"
                        >
                          Prefer email or phone?
                        </Link>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-warm pt-5">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <Button variant="secondary" size="md" onClick={() => goToStep(2)}>
                          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                          <span>Back</span>
                        </Button>
                        <Button variant="ghost" size="md" onClick={handleReset}>
                          <RotateCcw className="h-4 w-4" aria-hidden="true" />
                          <span>Start over</span>
                        </Button>
                      </div>
                      <Link
                        to="/calculators/wealth-calculator"
                        className="inline-flex items-center gap-1 text-xs font-medium text-forest hover:underline"
                      >
                        <span>Estimate with Wealth &amp; Goal Calculator</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                ) : null}
              </div>
            </div>

            {/* Right Sidebar Guidance Card */}
            <aside className="lg:col-span-4 space-y-5">
              <div className="rounded-2xl bg-forest p-6 sm:p-7 text-white space-y-5">
                <div className="space-y-2">
                  <p className="text-xs font-medium text-gold">A conversation before a portfolio</p>
                  <h2 className="font-display text-xl font-bold leading-snug text-white">
                    Start with what matters to you.
                  </h2>
                  <p className="text-xs sm:text-sm leading-relaxed text-[#dce8e3]">
                    Your goal is the starting point. Appropriate scheme evaluation also considers your time horizon, existing investments, liquidity needs, and comfort with market swings.
                  </p>
                </div>

                <div className="space-y-3 border-t border-white/15 pt-5">
                  <p className="text-xs font-semibold text-gold">What happens next</p>
                  <ol className="space-y-3 text-xs leading-relaxed text-[#e2ebe7]">
                    {NEXT_STEPS.map((ns) => (
                      <li key={ns.number} className="flex items-start gap-2.5">
                        <span className="mt-0.5 font-mono text-[11px] font-semibold text-gold shrink-0">
                          {ns.number}
                        </span>
                        <span>
                          <strong className="text-white font-semibold">{ns.title}.</strong>{' '}
                          {ns.description}
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>

                <div className="border-t border-white/15 pt-4 text-[11px] leading-relaxed text-[#c6d9d2]">
                  WhatsApp: <span className="font-semibold text-white tabular-nums">{SITE_CONFIG.phone}</span>
                  <br />
                  Selecting a goal here does not generate automated advice or guaranteed returns.
                </div>
              </div>

              <div className="rounded-2xl border border-border-warm bg-surface p-5 space-y-2.5">
                <p className="text-xs font-semibold text-ink">Explore tools first?</p>
                <p className="text-xs leading-relaxed text-muted-strong">
                  If you would like to check numbers before messaging us, our research tools and calculators are completely free to explore.
                </p>
                <div className="flex flex-col gap-2 pt-1 text-xs font-medium text-forest">
                  <Link to="/calculators/wealth-calculator" className="inline-flex items-center justify-between rounded-lg border border-border-warm bg-cream-subtle px-3 py-2 hover:border-forest/40 transition-colors">
                    <span>Wealth &amp; Goal Calculator</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                  <Link to="/research/compare" className="inline-flex items-center justify-between rounded-lg border border-border-warm bg-cream-subtle px-3 py-2 hover:border-forest/40 transition-colors">
                    <span>Compare Mutual Funds</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                  <Link to="/portfolio-xray" className="inline-flex items-center justify-between rounded-lg border border-border-warm bg-cream-subtle px-3 py-2 hover:border-forest/40 transition-colors">
                    <span>Portfolio X-Ray</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </aside>
          </div>
        </PageContainer>
      </section>

      {/* Supporting Section 1: What happens after submitting */}
      <section>
        <PageContainer className="space-y-6">
          <SectionHeading
            eyebrow="Clear Process"
            title="What happens after you share your details"
            description="No cold-calling pressure, no automatic form submissions, and no hurried portfolio changes."
          />
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {NEXT_STEPS.map((item) => (
              <div
                key={item.number}
                className="rounded-xl border border-border-warm bg-surface p-5 sm:p-6 space-y-2.5"
              >
                <span className="font-mono text-xs font-semibold text-gold-ink">
                  Step {item.number}
                </span>
                <h3 className="text-base font-semibold text-ink">{item.title}</h3>
                <p className="text-sm leading-relaxed text-muted-strong">{item.description}</p>
              </div>
            ))}
          </div>
        </PageContainer>
      </section>

      {/* Supporting Section 2: How ShriNivesh assists investors */}
      <section>
        <PageContainer className="space-y-6">
          <SectionHeading
            eyebrow="Investor Support"
            title={`How ${SITE_CONFIG.name} assists investors`}
            description="Calm research tools and structured guidance built around transparent mutual fund data."
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {ASSIST_ITEMS.map(({ icon: Icon, title, description, linkTo, linkLabel }) => (
              <div
                key={title}
                className="flex flex-col justify-between rounded-xl border border-border-warm bg-surface p-5 space-y-4"
              >
                <div className="space-y-2.5">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-cream text-forest">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <h3 className="text-sm font-semibold text-ink">{title}</h3>
                  <p className="text-xs leading-relaxed text-muted-strong">{description}</p>
                </div>
                <Link
                  to={linkTo}
                  className="inline-flex items-center gap-1 text-xs font-medium text-forest hover:underline"
                >
                  <span>{linkLabel}</span>
                  <ArrowRight className="h-3 w-3" aria-hidden="true" />
                </Link>
              </div>
            ))}
          </div>
        </PageContainer>
      </section>

      {/* Supporting Section 3: FAQs */}
      <section>
        <PageContainer>
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <SectionHeading
                eyebrow="Questions & Answers"
                title="Before you message us"
                description="Quick answers on privacy, WhatsApp message drafts, plan types, and mutual fund risks."
              />
            </div>

            <div className="lg:col-span-8 divide-y divide-border-warm rounded-2xl border border-border-warm bg-surface">
              {INVEST_FAQS.map((item) => {
                const isOpen = openFaqId === item.id;
                return (
                  <div key={item.id}>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={`${item.id}-panel`}
                      onClick={() => setOpenFaqId(isOpen ? '' : item.id)}
                      className="flex w-full items-center justify-between gap-4 px-5 py-4 sm:px-6 text-left transition-colors hover:bg-cream-subtle cursor-pointer"
                    >
                      <span className="text-sm sm:text-[15px] font-semibold text-ink">
                        {item.question}
                      </span>
                      <ChevronDown
                        className={cn(
                          'h-4 w-4 text-forest shrink-0 transition-transform duration-150',
                          isOpen ? 'rotate-180' : ''
                        )}
                        aria-hidden="true"
                      />
                    </button>
                    {isOpen ? (
                      <div
                        id={`${item.id}-panel`}
                        role="region"
                        className="px-5 pb-5 sm:px-6 text-sm leading-relaxed text-muted-strong"
                      >
                        {item.answer}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        </PageContainer>
      </section>

      {/* Distributor Disclosures */}
      <section>
        <PageContainer>
          <div className="rounded-xl border border-border-warm bg-cream-subtle px-5 py-4 text-xs leading-relaxed text-muted-strong space-y-1.5">
            <p className="font-semibold text-ink">Important Mutual Fund Disclosures</p>
            <p>{SITE_CONFIG.riskDisclaimer}</p>
            <p>
              {SITE_CONFIG.registrationNote} Selecting preferences on this page does not constitute personalised investment advice or promise any assured returns.{' '}
              <Link
                to="/disclosures"
                className="font-medium text-forest underline underline-offset-4 hover:text-forest-hover"
              >
                Read full disclosures
              </Link>
              .
            </p>
          </div>
        </PageContainer>
      </section>
    </div>
  );
}
