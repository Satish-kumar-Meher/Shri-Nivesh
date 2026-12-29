import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Plus, Search, X } from 'lucide-react';
import { queryKeys } from '@/api/queryKeys';
import { searchMfSchemes } from '@/services/mfApiService';
import { useDebounce } from '@/hooks/useDebounce';
import { formatNav } from '@/utils/currency';
import { cn } from '@/utils/cn';
import type { DirectoryScheme } from '@/types';

export interface SelectedSchemeRef {
  schemeCode: string;
  label?: string;
}

export interface SchemePickerProps {
  label?: string;
  placeholder?: string;
  planFilter?: 'All' | 'Direct' | 'Regular';
  growthOnly?: boolean;
  selectedCodes: string[];
  maxSchemes?: number;
  onSelect: (scheme: DirectoryScheme) => void;
  quickSuggestions?: { schemeCode: string; label: string }[];
  className?: string;
}

export function SchemePicker({
  label = 'Add a mutual fund scheme',
  placeholder = 'Name, AMC, or AMFI code',
  planFilter = 'All',
  growthOnly = false,
  selectedCodes,
  maxSchemes = 4,
  onSelect,
  quickSuggestions,
  className,
}: SchemePickerProps) {
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const debounced = useDebounce(query, 200);
  const isAtLimit = selectedCodes.length >= maxSchemes;

  const { data, isFetching } = useQuery({
    queryKey: queryKeys.mutualFunds.search(debounced, 20),
    queryFn: () => searchMfSchemes(debounced, 20),
    enabled: isOpen && !isAtLimit,
    staleTime: 5 * 60 * 1000,
  });

  const filteredItems = (data?.items ?? [])
    .filter((s) => {
      if (selectedCodes.includes(s.schemeCode)) return false;
      if (debounced.trim()) {
        if (planFilter !== 'All' && s.plan !== planFilter) return false;
        if (growthOnly && s.option !== 'Growth' && s.option !== 'Unknown') return false;
      }
      return true;
    })
    .slice(0, 8);

  useEffect(() => {
    setActiveIndex(0);
  }, [debounced, isOpen]);

  useEffect(() => {
    const onDocClick = (event: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const chooseScheme = (scheme: DirectoryScheme) => {
    onSelect(scheme);
    setQuery('');
    setIsOpen(false);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen && (event.key === 'ArrowDown' || event.key === 'Enter')) {
      setIsOpen(true);
      return;
    }
    if (event.key === 'Escape') {
      setIsOpen(false);
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (filteredItems.length > 0) {
        setActiveIndex((prev) => (prev + 1) % filteredItems.length);
      }
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (filteredItems.length > 0) {
        setActiveIndex((prev) => (prev <= 0 ? filteredItems.length - 1 : prev - 1));
      }
    } else if (event.key === 'Enter' && isOpen && filteredItems[activeIndex]) {
      event.preventDefault();
      chooseScheme(filteredItems[activeIndex]);
    }
  };

  return (
    <div ref={wrapperRef} className={cn('relative space-y-2', className)}>
      {label ? (
        <label className="block text-xs font-semibold text-ink">{label}</label>
      ) : null}

      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
          aria-hidden="true"
        />
        <input
          type="text"
          role="combobox"
          aria-expanded={isOpen && !isAtLimit}
          aria-autocomplete="list"
          aria-label={label}
          disabled={isAtLimit}
          value={query}
          onFocus={() => setIsOpen(true)}
          onChange={(event) => {
            setQuery(event.target.value);
            setIsOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder={
            isAtLimit
              ? `Maximum ${maxSchemes} schemes selected`
              : placeholder
          }
          className={cn(
            'h-10 w-full rounded-lg border border-border-warm bg-surface pl-9 pr-9 text-sm text-ink placeholder:text-muted/80 focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/15 transition-colors',
            isAtLimit && 'cursor-not-allowed bg-cream-subtle text-muted'
          )}
        />
        {query ? (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="Clear scheme picker input"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-muted hover:bg-cream hover:text-ink"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        ) : null}

        {isOpen && !isAtLimit ? (
          <div className="absolute z-30 mt-1.5 w-full rounded-xl border border-border-warm bg-surface shadow-sm overflow-hidden">
            {isFetching && filteredItems.length === 0 ? (
              <p className="px-4 py-3 text-xs text-muted">Searching AMFI directory...</p>
            ) : filteredItems.length === 0 ? (
              <p className="px-4 py-3 text-xs text-muted">
                No matching {planFilter !== 'All' ? `${planFilter} ` : ''}schemes found for “{query || 'popular'}”.
              </p>
            ) : (
              <ul role="listbox" className="max-h-72 divide-y divide-border-warm overflow-y-auto">
                {filteredItems.map((scheme, idx) => (
                  <li key={scheme.schemeCode} role="option" aria-selected={activeIndex === idx}>
                    <button
                      type="button"
                      onMouseDown={(event) => event.preventDefault()}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => chooseScheme(scheme)}
                      className={cn(
                        'flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors',
                        activeIndex === idx ? 'bg-cream' : 'hover:bg-cream'
                      )}
                    >
                      <div className="min-w-0">
                        <span className="block truncate text-sm font-medium text-ink">
                          {scheme.fullName}
                        </span>
                        <span className="mt-0.5 block truncate text-[11px] text-muted">
                          {scheme.fundHouse} · {scheme.subCategory} · #{scheme.schemeCode}
                        </span>
                      </div>
                      <span className="shrink-0 text-xs font-semibold text-forest tabular-nums">
                        {scheme.latestNav !== null ? formatNav(scheme.latestNav) : 'Add'}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : null}
      </div>

      {quickSuggestions && quickSuggestions.length > 0 && !isAtLimit ? (
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          <span className="text-[11px] text-muted">Quick add:</span>
          {quickSuggestions
            .filter((s) => !selectedCodes.includes(s.schemeCode))
            .map((s) => (
              <button
                key={s.schemeCode}
                type="button"
                onClick={() =>
                  onSelect({
                    schemeCode: s.schemeCode,
                    schemeName: s.label,
                    fullName: s.label,
                    fundHouse: '',
                    schemeType: 'Open Ended Schemes',
                    schemeCategory: '',
                    subCategory: '',
                    assetClass: 'Equity',
                    plan: 'Direct',
                    option: 'Growth',
                    isinGrowth: null,
                    isinDivReinvestment: null,
                    latestNav: null,
                    latestNavDate: null,
                    source: 'AMFI_OFFICIAL',
                  })
                }
                className="inline-flex items-center gap-1 rounded-md border border-border-warm bg-cream-subtle px-2 py-1 text-[11px] font-medium text-ink hover:border-forest/40 hover:text-forest transition-colors"
              >
                <Plus className="h-3 w-3" aria-hidden="true" />
                <span>{s.label}</span>
              </button>
            ))}
        </div>
      ) : null}
    </div>
  );
}
