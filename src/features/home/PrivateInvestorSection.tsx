import { useEffect, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowRight,
  Clock,
  Compass,
  Layers,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react';
import { PageContainer } from '@/components/ui';
import { SITE_CONFIG } from '@/config/site';
import { cn } from '@/utils/cn';
import { formatCompactINR } from '@/utils/currency';

const WHATSAPP_NUMBER = SITE_CONFIG.phone.replace(/\D/g, '');

const STRATEGY_PILLARS = [
  {
    icon: Layers,
    title: 'Portfolio Diversification',
    detail: 'Balance across AMCs, styles & market caps',
  },
  {
    icon: Compass,
    title: 'Asset Allocation',
    detail: 'Structured equity, debt & hybrid mix',
  },
  {
    icon: Clock,
    title: 'Investment Horizon',
    detail: 'Aligned to multi-year wealth milestones',
  },
  {
    icon: Wallet,
    title: 'Liquidity Planning',
    detail: 'Accessible buffers without disrupting compounding',
  },
] as const;

function formatIndianDigits(rawDigits: string): string {
  if (!rawDigits) return '';
  const num = Number(rawDigits);
  if (!Number.isFinite(num)) return '';
  return new Intl.NumberFormat('en-IN').format(num);
}

function buildPrivateDiscussionMessage(formattedAmount: string): string {
  return [
    'Hi ShriNivesh,',
    '',
    'I am interested in a private investment strategy discussion.',
    '',
    `My Proposed Investment Amount: ₹${formattedAmount}`,
    '',
    'I would like to discuss portfolio diversification, asset allocation, investment horizon and suitable mutual fund investment options.',
    '',
    'Please contact me regarding the next steps.',
    '',
    'Thank you.',
  ].join('\n');
}

export function PrivateInvestorSection() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [rawDigits, setRawDigits] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isModalOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsModalOpen(false);
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isModalOpen]);

  const formattedDisplay = formatIndianDigits(rawDigits);
  const numericValue = rawDigits ? Number(rawDigits) : 0;

  const handleAmountChange = (value: string) => {
    const digitsOnly = value.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
    setRawDigits(digitsOnly);
    if (error) setError(null);
  };

  const isAmountValid = Boolean(rawDigits) && Number.isFinite(numericValue) && numericValue > 0;
  const whatsappUrl = isAmountValid
    ? `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(buildPrivateDiscussionMessage(formattedDisplay))}`
    : '#';

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();

    if (!isAmountValid) {
      setError('Please enter a valid investment amount greater than ₹0.');
    }
  };

  return (
    <section aria-labelledby="private-investor-heading">
      <PageContainer>
        <div className="relative overflow-hidden rounded-2xl border border-gold/25 bg-forest p-7 sm:p-10 lg:p-12 text-white">
          {/* Subtle decorative ambient glow */}
          <div
            className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-gold/10 blur-3xl"
            aria-hidden="true"
          />

          <div className="relative grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10">
            {/* Left Copy & CTA */}
            <div className="lg:col-span-7 space-y-5">
              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-gold/40 bg-white/10 px-3 py-1 text-[11px] font-semibold tracking-wide text-gold">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>For High-Value Investors</span>
                </span>
                <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#cfe0d9]">
                  PRIVATE INVESTOR SERVICES
                </span>
              </div>

              <h2
                id="private-investor-heading"
                className="font-display text-[26px] sm:text-[32px] lg:text-[36px] font-bold leading-[1.15] tracking-tight text-white max-w-[24ch]"
              >
                Investing ₹1 Crore or More? Think Beyond Fund Selection.
              </h2>

              <p className="max-w-[54ch] text-sm sm:text-base leading-relaxed text-[#dbe8e2]">
                Understand portfolio diversification, asset allocation, investment horizon and liquidity requirements with a more informed investment approach.
              </p>

              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(true)}
                  className="group inline-flex h-12 items-center justify-center gap-2.5 rounded-xl bg-gold px-6 text-sm font-semibold text-[#172822] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#e1a866] hover:shadow-md cursor-pointer"
                >
                  <span>Request a Private Discussion</span>
                  <ArrowRight
                    className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </button>
              </div>
            </div>

            {/* Right Minimalist Strategy Pillars */}
            <div className="lg:col-span-5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1">
                {STRATEGY_PILLARS.map(({ icon: Icon, title, detail }) => (
                  <div
                    key={title}
                    className="flex items-start gap-3.5 rounded-xl border border-white/15 bg-white/[0.06] px-4 py-3.5 backdrop-blur-xs transition-colors hover:border-gold/35 hover:bg-white/[0.09]"
                  >
                    <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gold/15 text-gold">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white">{title}</p>
                      <p className="mt-0.5 text-xs leading-relaxed text-[#cfe0d9]">
                        {detail}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </PageContainer>

      {/* Private Discussion Modal */}
      <AnimatePresence>
        {isModalOpen ? (
          <motion.div
            key="private-discussion-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-forest/45 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-labelledby="private-discussion-modal-title"
            onClick={(event) => {
              if (event.target === event.currentTarget) setIsModalOpen(false);
            }}
          >
            <motion.div
              key="private-discussion-panel"
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 8 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="w-full max-w-lg overflow-hidden rounded-2xl border border-border-warm bg-surface shadow-popover"
            >
              {/* Modal Header */}
              <div className="flex items-start justify-between gap-4 border-b border-border-warm bg-forest px-5 py-4 sm:px-6 sm:py-5 text-white">
                <div>
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-gold">
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Private Investor Services</span>
                  </div>
                  <h3
                    id="private-discussion-modal-title"
                    className="mt-1 font-display text-lg sm:text-xl font-bold tracking-tight text-white"
                  >
                    Let&apos;s Discuss Your Investment Goals.
                  </h3>
                  <p className="mt-1 text-xs sm:text-[13px] leading-relaxed text-[#dbe8e2]">
                    Share your investment amount to initiate a private discussion with ShriNivesh.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  aria-label="Close modal"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-white/85 transition-colors hover:bg-white/20 hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              {/* Modal Form */}
              <form onSubmit={handleSubmit} noValidate>
                <div className="px-5 py-5 sm:px-6 space-y-4">
                  <div>
                    <label
                      htmlFor="private-investment-amount"
                      className="block text-xs sm:text-[13px] font-semibold text-ink mb-1.5"
                    >
                      Total Amount You Are Looking to Invest (₹){' '}
                      <span className="text-negative" aria-hidden="true">*</span>
                    </label>
                    <div className="relative">
                      <span
                        className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-forest"
                        aria-hidden="true"
                      >
                        ₹
                      </span>
                      <input
                        id="private-investment-amount"
                        type="text"
                        inputMode="numeric"
                        required
                        autoFocus
                        value={formattedDisplay}
                        onChange={(e) => handleAmountChange(e.target.value)}
                        placeholder="Enter investment amount (e.g. 1,00,00,000)"
                        className={cn(
                          'h-11 w-full rounded-xl border bg-cream-subtle pl-8 pr-4 text-sm font-medium text-ink placeholder:font-normal placeholder:text-muted focus:bg-surface focus:outline-none focus:ring-2 tabular-nums',
                          error
                            ? 'border-negative focus:border-negative focus:ring-negative/15'
                            : 'border-border-warm focus:border-forest focus:ring-forest/15'
                        )}
                      />
                    </div>

                    {error ? (
                      <p
                        role="alert"
                        className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-negative"
                      >
                        <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{error}</span>
                      </p>
                    ) : numericValue > 0 ? (
                      <p className="mt-1.5 text-xs text-forest font-medium tabular-nums">
                        Formatted value: {formatCompactINR(numericValue)}
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="border-t border-border-warm bg-cream-subtle px-5 py-4 sm:px-6 space-y-2.5">
                  <a
                    href={whatsappUrl}
                    target={isAmountValid ? '_blank' : undefined}
                    rel={isAmountValid ? 'noopener noreferrer' : undefined}
                    onClick={(event) => {
                      if (!isAmountValid) {
                        event.preventDefault();
                        setError('Please enter a valid investment amount greater than ₹0.');
                      }
                    }}
                    className="group inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-forest px-5 text-sm font-semibold text-white transition-all duration-200 hover:bg-forest-hover hover:shadow-sm cursor-pointer"
                  >
                    <MessageCircle className="h-4 w-4 text-gold shrink-0" aria-hidden="true" />
                    <span>Continue to WhatsApp</span>
                    <ArrowRight
                      className="h-4 w-4 text-gold transition-transform duration-200 group-hover:translate-x-0.5 shrink-0"
                      aria-hidden="true"
                    />
                  </a>

                  <div className="flex items-center justify-center gap-1.5 text-[11px] text-muted">
                    <ShieldCheck className="h-3.5 w-3.5 text-forest shrink-0" aria-hidden="true" />
                    <span>
                      Private &amp; confidential · Opens a pre-filled WhatsApp message
                    </span>
                  </div>
                </div>
              </form>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </section>
  );
}
