import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { ChevronDown, Search, X } from 'lucide-react';
import { cn } from '@/utils/cn';
import type { FundHouseDirectoryRow } from '@/types/fundHouse';

interface FundHouseSelectorProps {
  amcs: FundHouseDirectoryRow[];
  selectedSlug: string | null;
  onSelect: (slug: string | null) => void;
  disabled?: boolean;
}

export function FundHouseSelector({
  amcs,
  selectedSlug,
  onSelect,
  disabled = false,
}: FundHouseSelectorProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const selected = useMemo(
    () => amcs.find((a) => a.slug === selectedSlug) ?? null,
    [amcs, selectedSlug]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return amcs;
    return amcs.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        a.shortName.toLowerCase().includes(q) ||
        a.slug.toLowerCase().includes(q)
    );
  }, [amcs, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [filtered.length, query]);

  useEffect(() => {
    function handleOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const handleChoose = (slug: string) => {
    onSelect(slug);
    setOpen(false);
    setQuery('');
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((prev) => Math.min(prev + 1, Math.max(filtered.length - 1, 0)));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((prev) => Math.max(prev - 1, 0));
    } else if (event.key === 'Enter' && filtered[activeIndex]) {
      event.preventDefault();
      handleChoose(filtered[activeIndex].slug);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      setOpen(false);
    }
  };

  return (
    <div ref={containerRef} className="relative w-full max-w-md">
      <label
        htmlFor="fund-house-combobox-trigger"
        className="block text-[11px] font-semibold uppercase tracking-wider text-muted mb-1.5"
      >
        Fund House
      </label>
      <div className="flex items-center gap-2">
        <button
          id="fund-house-combobox-trigger"
          type="button"
          disabled={disabled}
          aria-expanded={open}
          aria-haspopup="listbox"
          onClick={() => {
            setOpen((prev) => {
              const next = !prev;
              if (next) {
                window.setTimeout(() => inputRef.current?.focus(), 20);
              }
              return next;
            });
          }}
          className={cn(
            'flex h-11 w-full items-center justify-between gap-2 rounded-full border border-border-warm bg-surface px-4 text-left text-sm transition-colors',
            'hover:border-forest/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-forest/30',
            disabled && 'cursor-not-allowed opacity-60'
          )}
        >
          <span className={cn('truncate', selected ? 'font-medium text-ink' : 'text-muted')}>
            {selected ? selected.name : 'Choose a fund house'}
          </span>
          <ChevronDown
            className={cn('h-4 w-4 shrink-0 text-muted transition-transform', open && 'rotate-180')}
            aria-hidden="true"
          />
        </button>

        {selected && (
          <button
            type="button"
            onClick={() => {
              onSelect(null);
              setQuery('');
              setOpen(false);
            }}
            aria-label="Clear selected fund house"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-border-warm bg-surface text-muted hover:border-forest/50 hover:text-ink transition-colors"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {open && (
        <div className="absolute left-0 right-0 z-40 mt-2 rounded-xl border border-border-warm bg-surface shadow-lg">
          <div className="border-b border-border-warm p-2.5">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Search AMC name..."
                aria-label="Search fund house"
                className="h-9 w-full rounded-lg border border-border-warm bg-cream-subtle pl-9 pr-9 text-sm text-ink placeholder:text-muted focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/15 transition-colors"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    inputRef.current?.focus();
                  }}
                  aria-label="Clear AMC search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted hover:bg-cream hover:text-ink cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : null}
            </div>
          </div>

          <ul
            role="listbox"
            aria-label="Fund houses"
            className="max-h-72 divide-y divide-border-warm overflow-y-auto"
          >
            {filtered.length === 0 ? (
              <li className="px-4 py-6 text-center text-sm text-muted">
                No fund house matches &ldquo;{query}&rdquo;.
              </li>
            ) : (
              filtered.map((amc, idx) => {
                const isSelected = amc.slug === selectedSlug;
                const isActive = idx === activeIndex;
                return (
                  <li
                    key={amc.slug}
                    role="option"
                    aria-selected={isSelected}
                  >
                    <button
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => handleChoose(amc.slug)}
                      className={cn(
                        'flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left text-sm transition-colors cursor-pointer',
                        isSelected
                          ? 'bg-forest/10 font-semibold text-forest'
                          : isActive
                            ? 'bg-cream text-ink'
                            : 'text-ink hover:bg-cream'
                      )}
                    >
                      <span className="truncate">{amc.name}</span>
                      <span className="shrink-0 text-xs font-semibold tabular-nums text-forest">
                        {amc.fundCount} funds
                      </span>
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
