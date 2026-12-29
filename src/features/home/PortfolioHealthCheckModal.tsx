import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  FolderPlus,
  MessageCircle,
  Plus,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { queryKeys } from '@/api/queryKeys';
import { LiveSearchDropdown } from '@/components/ui/LiveSearchDropdown';
import { SITE_CONFIG } from '@/config/site';
import { useDebounce } from '@/hooks/useDebounce';
import { searchMfSchemes } from '@/services/mfApiService';
import type { DirectoryScheme } from '@/types';
import { cn } from '@/utils/cn';
import { formatINR } from '@/utils/currency';

export interface PortfolioFundEntry {
  scheme: DirectoryScheme;
  amount: string;
  allocation: string;
}

export interface PortfolioHealthCheckModalProps {
  open: boolean;
  onClose: () => void;
  entries: PortfolioFundEntry[];
  onEntriesChange: (entries: PortfolioFundEntry[]) => void;
}

const WHATSAPP_NUMBER = SITE_CONFIG.phone.replace(/\D/g, '');

function validateEntry(entry: PortfolioFundEntry): {
  amountError?: string;
  allocationError?: string;
} {
  const errors: { amountError?: string; allocationError?: string } = {};

  if (entry.amount.trim() !== '') {
    const parsed = Number(entry.amount);
    if (!Number.isFinite(parsed) || parsed < 0) {
      errors.amountError = 'Enter a valid amount (₹0 or more).';
    }
  }

  if (entry.allocation.trim() !== '') {
    const parsed = Number(entry.allocation);
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100) {
      errors.allocationError = 'Allocation must be between 0% and 100%.';
    }
  }

  return errors;
}

function buildPortfolioHealthCheckMessage(entries: PortfolioFundEntry[]): string {
  const lines: string[] = [
    'Hi ShriNivesh,',
    '',
    'I would like to request a Free Mutual Fund Portfolio Health Check.',
  ];

  if (entries.length > 0) {
    lines.push('', 'My Portfolio Details:');
    entries.forEach((entry, index) => {
      lines.push('', `${index + 1}. ${entry.scheme.fullName || entry.scheme.schemeName}`);

      const rawAmount = entry.amount.trim();
      if (rawAmount !== '') {
        const parsedAmount = Number(rawAmount);
        const formattedAmount = Number.isFinite(parsedAmount)
          ? formatINR(parsedAmount)
          : `₹${rawAmount}`;
        lines.push(`   Investment Amount: ${formattedAmount}`);
      }

      const rawAllocation = entry.allocation.trim();
      if (rawAllocation !== '') {
        const parsedAllocation = Number(rawAllocation);
        const formattedAllocation = Number.isFinite(parsedAllocation)
          ? `${parsedAllocation}%`
          : `${rawAllocation}%`;
        lines.push(`   Allocation: ${formattedAllocation}`);
      }
    });
  }

  lines.push('', 'Please help me analyse my portfolio.', '', 'Thank you.');
  return lines.join('\n');
}

export function PortfolioHealthCheckModal({
  open,
  onClose,
  entries,
  onEntriesChange,
}: PortfolioHealthCheckModalProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [duplicateError, setDuplicateError] = useState<string | null>(null);
  const [showValidation, setShowValidation] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  const debouncedQuery = useDebounce(searchQuery, 200);

  const { data, isFetching } = useQuery({
    queryKey: queryKeys.mutualFunds.search(debouncedQuery, 12),
    queryFn: () => searchMfSchemes(debouncedQuery, 12),
    staleTime: 5 * 60 * 1000,
    enabled: open,
  });

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  const addedCodes = useMemo(
    () => new Set(entries.map((entry) => entry.scheme.schemeCode)),
    [entries]
  );

  const entryErrors = useMemo(
    () => entries.map((entry) => validateEntry(entry)),
    [entries]
  );

  const hasFieldErrors = entryErrors.some(
    (err) => Boolean(err.amountError) || Boolean(err.allocationError)
  );

  const totalAllocation = useMemo(() => {
    return entries.reduce((sum, entry) => {
      if (entry.allocation.trim() === '') return sum;
      const val = Number(entry.allocation);
      return Number.isFinite(val) && val >= 0 ? sum + val : sum;
    }, 0);
  }, [entries]);

  const handleSelectScheme = (scheme: DirectoryScheme) => {
    if (addedCodes.has(scheme.schemeCode)) {
      setDuplicateError(`"${scheme.schemeName}" is already added to your portfolio.`);
      return;
    }

    setDuplicateError(null);
    onEntriesChange([...entries, { scheme, amount: '', allocation: '' }]);
    setSearchQuery('');
  };

  const handleUpdateEntry = (
    schemeCode: string,
    field: 'amount' | 'allocation',
    value: string
  ) => {
    onEntriesChange(
      entries.map((entry) =>
        entry.scheme.schemeCode === schemeCode ? { ...entry, [field]: value } : entry
      )
    );
  };

  const handleRemoveEntry = (schemeCode: string) => {
    setDuplicateError(null);
    onEntriesChange(entries.filter((entry) => entry.scheme.schemeCode !== schemeCode));
  };

  const handleFocusSearch = () => {
    const input = searchContainerRef.current?.querySelector('input');
    if (input) {
      input.scrollIntoView({ behavior: 'smooth', block: 'center' });
      input.focus();
    }
  };

  const whatsappUrl = useMemo(() => {
    const message = buildPortfolioHealthCheckMessage(entries);
    return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
  }, [entries]);

  const schemes = data?.items ?? [];

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          key="portfolio-health-check-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-forest/40 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="portfolio-health-modal-title"
          onClick={(event) => {
            if (event.target === event.currentTarget) onClose();
          }}
        >
          <motion.div
            key="portfolio-health-check-panel"
            initial={{ opacity: 0, scale: 0.96, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 10 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-border-warm bg-surface shadow-popover"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-4 border-b border-border-warm bg-forest px-5 py-4 sm:px-6 sm:py-5 text-white">
              <div>
                <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-gold">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Free Portfolio Health Check</span>
                </div>
                <h2
                  id="portfolio-health-modal-title"
                  className="mt-1 font-display text-lg sm:text-xl font-bold tracking-tight text-white"
                >
                  Let&apos;s Understand Your Portfolio
                </h2>
                <p className="mt-1 text-xs sm:text-[13px] leading-relaxed text-[#dbe8e2]">
                  Add your mutual fund investments below to request a personalised portfolio health check.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-white/85 transition-colors hover:bg-white/20 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 min-h-[370px] overflow-y-auto px-5 py-5 sm:px-6 space-y-5">
              {/* Searchable Fund Autocomplete */}
              <div ref={searchContainerRef} className="space-y-2">
                <LiveSearchDropdown<DirectoryScheme>
                  label="Search & Add Mutual Fund"
                  ariaLabel="Search Indian mutual fund schemes"
                  placeholder="Type scheme name, fund house, or AMFI code (e.g. HDFC Flexi Cap)..."
                  value={searchQuery}
                  onChange={(val) => {
                    setSearchQuery(val);
                    if (duplicateError) setDuplicateError(null);
                  }}
                  onClear={() => {
                    setSearchQuery('');
                    setDuplicateError(null);
                  }}
                  items={schemes}
                  isLoading={isFetching}
                  loadingMessage="Searching Indian mutual fund schemes..."
                  emptyMessage={
                    searchQuery.trim()
                      ? `No matching schemes found for “${searchQuery.trim()}”.`
                      : 'Start typing a mutual fund name to see suggestions.'
                  }
                  getItemKey={(scheme) => scheme.schemeCode}
                  onSelect={handleSelectScheme}
                  inputClassName="h-11 bg-cream-subtle focus:bg-surface"
                  header={
                    searchQuery.trim()
                      ? `Matching schemes${data?.total ? ` (${data.total.toLocaleString('en-IN')} found)` : ''}`
                      : 'Popular Indian mutual fund schemes'
                  }
                  renderItem={(scheme) => {
                    const isAdded = addedCodes.has(scheme.schemeCode);
                    return (
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-[13px] font-medium text-ink whitespace-normal break-words leading-snug">
                            {scheme.fullName || scheme.schemeName}
                          </p>
                          <p className="mt-0.5 text-[11px] text-muted">
                            {scheme.subCategory} · {scheme.plan} · AMFI {scheme.schemeCode}
                          </p>
                        </div>
                        {isAdded ? (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-forest/10 px-2 py-0.5 text-[11px] font-medium text-forest">
                            <Check className="h-3 w-3" aria-hidden="true" />
                            Added
                          </span>
                        ) : (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-border-warm bg-cream-subtle px-2 py-0.5 text-[11px] font-medium text-forest">
                            <Plus className="h-3 w-3" aria-hidden="true" />
                            Add
                          </span>
                        )}
                      </div>
                    );
                  }}
                />

                {duplicateError ? (
                  <p
                    role="alert"
                    className="flex items-center gap-1.5 text-xs font-medium text-negative"
                  >
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{duplicateError}</span>
                  </p>
                ) : null}
              </div>

              {/* Added Funds List */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-strong">
                    Your Portfolio ({entries.length}{' '}
                    {entries.length === 1 ? 'Fund' : 'Funds'})
                  </h3>
                  {totalAllocation > 0 ? (
                    <span
                      className={cn(
                        'text-xs font-medium tabular-nums',
                        totalAllocation > 100 ? 'text-gold-ink' : 'text-forest'
                      )}
                    >
                      Total Allocation: {Number(totalAllocation.toFixed(2))}%
                    </span>
                  ) : null}
                </div>

                {totalAllocation > 100 ? (
                  <div className="flex items-start gap-2 rounded-xl border border-gold/40 bg-cream-subtle px-3.5 py-2.5 text-xs text-gold-ink">
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      Total allocation is {Number(totalAllocation.toFixed(2))}% (above 100%). You can adjust percentages or still submit as is.
                    </span>
                  </div>
                ) : null}

                {entries.length === 0 ? (
                  <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border-warm bg-cream-subtle px-5 py-7 text-center">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-forest/10 text-forest">
                      <FolderPlus className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <p className="mt-3 text-sm font-semibold text-ink">
                      No mutual funds added yet
                    </p>
                    <p className="mt-1 max-w-sm text-xs leading-relaxed text-muted">
                      Search and select your mutual fund schemes above. Amount and allocation are optional — you can also continue directly to WhatsApp.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <AnimatePresence initial={false}>
                      {entries.map((entry, idx) => {
                        const err = showValidation ? entryErrors[idx] : {};
                        return (
                          <motion.div
                            key={entry.scheme.schemeCode}
                            layout
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, x: -16 }}
                            transition={{ duration: 0.18 }}
                            className="rounded-xl border border-border-warm bg-cream-subtle p-4"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <p className="text-[11px] font-medium text-gold-ink">
                                  Fund {idx + 1} · {entry.scheme.subCategory} · {entry.scheme.plan}
                                </p>
                                <h4 className="mt-0.5 text-sm font-semibold leading-snug text-ink break-words">
                                  {entry.scheme.fullName || entry.scheme.schemeName}
                                </h4>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleRemoveEntry(entry.scheme.schemeCode)}
                                aria-label={`Remove ${entry.scheme.schemeName}`}
                                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-border-warm bg-surface text-muted transition-colors hover:border-negative/30 hover:bg-negative/10 hover:text-negative cursor-pointer"
                              >
                                <X className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </div>

                            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                              <div>
                                <label
                                  htmlFor={`amount-${entry.scheme.schemeCode}`}
                                  className="block text-[11px] font-medium text-muted-strong mb-1"
                                >
                                  Investment Amount (₹){' '}
                                  <span className="text-muted font-normal">(Optional)</span>
                                </label>
                                <input
                                  id={`amount-${entry.scheme.schemeCode}`}
                                  type="number"
                                  min="0"
                                  step="any"
                                  inputMode="decimal"
                                  value={entry.amount}
                                  onChange={(e) =>
                                    handleUpdateEntry(
                                      entry.scheme.schemeCode,
                                      'amount',
                                      e.target.value
                                    )
                                  }
                                  placeholder="e.g. 200000"
                                  className={cn(
                                    'h-9 w-full rounded-lg border bg-surface px-3 text-sm text-ink placeholder:text-muted focus:outline-none focus:ring-2 tabular-nums',
                                    err.amountError
                                      ? 'border-negative focus:border-negative focus:ring-negative/15'
                                      : 'border-border-warm focus:border-forest focus:ring-forest/15'
                                  )}
                                />
                                {err.amountError ? (
                                  <p className="mt-1 text-[11px] text-negative">
                                    {err.amountError}
                                  </p>
                                ) : null}
                              </div>

                              <div>
                                <label
                                  htmlFor={`allocation-${entry.scheme.schemeCode}`}
                                  className="block text-[11px] font-medium text-muted-strong mb-1"
                                >
                                  Portfolio Allocation (%){' '}
                                  <span className="text-muted font-normal">(Optional)</span>
                                </label>
                                <input
                                  id={`allocation-${entry.scheme.schemeCode}`}
                                  type="number"
                                  min="0"
                                  max="100"
                                  step="any"
                                  inputMode="decimal"
                                  value={entry.allocation}
                                  onChange={(e) =>
                                    handleUpdateEntry(
                                      entry.scheme.schemeCode,
                                      'allocation',
                                      e.target.value
                                    )
                                  }
                                  placeholder="e.g. 40"
                                  className={cn(
                                    'h-9 w-full rounded-lg border bg-surface px-3 text-sm text-ink placeholder:text-muted focus:outline-none focus:ring-2 tabular-nums',
                                    err.allocationError
                                      ? 'border-negative focus:border-negative focus:ring-negative/15'
                                      : 'border-border-warm focus:border-forest focus:ring-forest/15'
                                  )}
                                />
                                {err.allocationError ? (
                                  <p className="mt-1 text-[11px] text-negative">
                                    {err.allocationError}
                                  </p>
                                ) : null}
                              </div>
                            </div>
                          </motion.div>
                        );
                      })}
                    </AnimatePresence>
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleFocusSearch}
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-forest/40 bg-surface px-4 text-xs sm:text-sm font-semibold text-forest transition-colors hover:border-forest hover:bg-cream-subtle cursor-pointer"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Add Another Fund</span>
                </button>
              </div>
            </div>

            {/* Footer / Submission */}
            <div className="border-t border-border-warm bg-cream-subtle px-5 py-4 sm:px-6 space-y-2.5">
              {showValidation && hasFieldErrors ? (
                <p
                  role="alert"
                  className="flex items-center justify-center gap-1.5 text-xs font-medium text-negative"
                >
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Please fix the highlighted investment details before continuing.</span>
                </p>
              ) : null}

              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(event) => {
                  setShowValidation(true);
                  if (hasFieldErrors) {
                    event.preventDefault();
                  }
                }}
                className="group inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-forest px-5 text-sm font-semibold text-white transition-all duration-200 hover:bg-forest-hover hover:shadow-sm cursor-pointer"
              >
                <MessageCircle className="h-4 w-4 text-gold shrink-0" aria-hidden="true" />
                <span>Submit &amp; Continue to WhatsApp</span>
                <ArrowRight
                  className="h-4 w-4 text-gold transition-transform duration-200 group-hover:translate-x-0.5 shrink-0"
                  aria-hidden="true"
                />
              </a>

              <div className="flex items-center justify-center gap-1.5 text-[11px] text-muted">
                <ShieldCheck className="h-3.5 w-3.5 text-forest shrink-0" aria-hidden="true" />
                <span>
                  Your portfolio details stay in your browser and open directly as a WhatsApp draft.
                </span>
              </div>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
