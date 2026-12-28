import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Search, X } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { queryKeys } from '@/api/queryKeys';
import { searchMfSchemes } from '@/services/mfApiService';
import { CALCULATOR_MODULES, RESEARCH_MODULES } from '@/config/navigation';
import { useDebounce } from '@/hooks/useDebounce';
import { useUiStore } from '@/hooks/useUiStore';
import { formatNav } from '@/utils/currency';
import { formatDisplayDate } from '@/utils/date';
import { cn } from '@/utils/cn';
import type { DirectoryScheme } from '@/types';

type SearchResultEntry =
  | { kind: 'tool'; id: string; to: string; title: string; group: string; phaseTarget: string }
  | { kind: 'scheme'; id: string; to: string; scheme: DirectoryScheme };

export function SearchModal() {
  const navigate = useNavigate();
  const { isSearchOpen, closeSearch } = useUiStore();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(-1);
  const debouncedQuery = useDebounce(query, 200);

  const { data, isFetching, isError, refetch } = useQuery({
    queryKey: queryKeys.mutualFunds.search(debouncedQuery, 8),
    queryFn: () => searchMfSchemes(debouncedQuery, 8),
    enabled: isSearchOpen,
    staleTime: 5 * 60 * 1000,
  });

  const matchingTools = useMemo(() => {
    const trimmed = debouncedQuery.trim().toLowerCase();
    if (!trimmed) return [];
    return [...RESEARCH_MODULES, ...CALCULATOR_MODULES]
      .filter(
        (item) =>
          item.title.toLowerCase().includes(trimmed) ||
          item.description.toLowerCase().includes(trimmed)
      )
      .slice(0, 4);
  }, [debouncedQuery]);

  const schemes = useMemo(() => data?.items ?? [], [data?.items]);

  const flatEntries = useMemo<SearchResultEntry[]>(() => {
    const list: SearchResultEntry[] = [];
    for (const tool of matchingTools) {
      list.push({
        kind: 'tool',
        id: `tool-${tool.to}`,
        to: tool.to,
        title: tool.title,
        group: tool.group,
        phaseTarget: tool.phaseTarget,
      });
    }
    for (const scheme of schemes) {
      list.push({
        kind: 'scheme',
        id: `scheme-${scheme.schemeCode}`,
        to: `/mutual-funds/${scheme.schemeCode}`,
        scheme,
      });
    }
    return list;
  }, [matchingTools, schemes]);

  useEffect(() => {
    setActiveIndex(flatEntries.length > 0 ? 0 : -1);
  }, [flatEntries.length, debouncedQuery, isSearchOpen]);

  const handleClose = () => {
    setQuery('');
    setActiveIndex(-1);
    closeSearch();
  };

  const navigateToEntry = (entry: SearchResultEntry) => {
    handleClose();
    navigate(entry.to);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      if (flatEntries.length === 0) return;
      event.preventDefault();
      setActiveIndex((prev) => (prev + 1) % flatEntries.length);
    } else if (event.key === 'ArrowUp') {
      if (flatEntries.length === 0) return;
      event.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? flatEntries.length - 1 : prev - 1));
    } else if (event.key === 'Enter') {
      if (activeIndex >= 0 && activeIndex < flatEntries.length) {
        event.preventDefault();
        navigateToEntry(flatEntries[activeIndex]);
      } else if (query.trim()) {
        event.preventDefault();
        handleClose();
        navigate(`/mutual-funds?q=${encodeURIComponent(query.trim())}`);
      }
    }
  };

  const activeEntryId =
    activeIndex >= 0 && activeIndex < flatEntries.length ? flatEntries[activeIndex].id : undefined;

  return (
    <Modal
      open={isSearchOpen}
      onClose={handleClose}
      title="Search ShriNivesh"
      description="Live search across AMFI-registered mutual fund schemes, AMCs, research modules, and calculators."
    >
      <div className="space-y-4">
        <div className="relative">
          <Input
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Search by scheme name, AMC, or AMFI code (e.g. Parag Parikh, 122639)"
            leadingIcon={<Search className="h-4 w-4" />}
            aria-label="Search schemes, research tools, or calculators"
            aria-autocomplete="list"
            aria-controls="shrinivesh-search-results"
            aria-activedescendant={activeEntryId}
            className={query ? 'pr-9' : undefined}
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search query"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-muted hover:bg-cream hover:text-ink transition-colors"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
          <span>
            {data?.source === 'MFAPI'
              ? 'Source: MFapi.in live lookup'
              : data?.latestDate
                ? `Source: AMFI NAVAll.txt · As of ${formatDisplayDate(data.latestDate)}`
                : 'Source: AMFI official scheme directory'}
            {data?.isStale ? ' (cached)' : ''}
          </span>
          <span className="hidden sm:inline text-[11px]">
            Use ↑ ↓ to select, Enter to open
          </span>
        </div>

        <div
          id="shrinivesh-search-results"
          role="listbox"
          aria-label="Search results"
          className="max-h-[380px] space-y-4 overflow-y-auto pr-1"
        >
          {matchingTools.length > 0 ? (
            <div>
              <h3 className="mb-2 text-xs font-medium text-muted-strong">Tools & Research</h3>
              <ul className="divide-y divide-border-warm rounded-lg border border-border-warm">
                {matchingTools.map((tool, toolIdx) => {
                  const isActive = activeIndex === toolIdx;
                  return (
                    <li key={tool.to} id={`tool-${tool.to}`} role="option" aria-selected={isActive}>
                      <button
                        type="button"
                        onClick={() =>
                          navigateToEntry({
                            kind: 'tool',
                            id: `tool-${tool.to}`,
                            to: tool.to,
                            title: tool.title,
                            group: tool.group,
                            phaseTarget: tool.phaseTarget,
                          })
                        }
                        onMouseEnter={() => setActiveIndex(toolIdx)}
                        className={cn(
                          'flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors',
                          isActive ? 'bg-cream' : 'hover:bg-cream'
                        )}
                      >
                        <div className="min-w-0">
                          <span className="block truncate text-sm font-medium text-ink">
                            {tool.title}
                          </span>
                          <span className="block truncate text-xs text-muted">{tool.group}</span>
                        </div>
                        <ArrowRight className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}

          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="text-xs font-medium text-muted-strong">
                {debouncedQuery.trim()
                  ? `Mutual Fund Schemes (${data?.total ?? schemes.length} matching)`
                  : 'Popular Mutual Fund Schemes'}
              </h3>
              {debouncedQuery.trim() && (data?.total ?? 0) > schemes.length ? (
                <button
                  type="button"
                  onClick={() => {
                    const q = query.trim();
                    handleClose();
                    navigate(`/mutual-funds?q=${encodeURIComponent(q)}`);
                  }}
                  className="text-xs font-medium text-forest hover:underline"
                >
                  View all in directory →
                </button>
              ) : null}
            </div>

            {isFetching && schemes.length === 0 ? (
              <div className="space-y-2 rounded-lg border border-border-warm p-3">
                {[0, 1, 2, 3].map((row) => (
                  <div
                    key={row}
                    className="h-11 animate-pulse rounded bg-cream-subtle"
                  />
                ))}
              </div>
            ) : isError ? (
              <div className="rounded-lg border border-border-warm bg-cream-subtle px-4 py-6 text-center space-y-3">
                <p className="text-xs text-muted-strong">
                  Live scheme search is temporarily unavailable.
                </p>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    void refetch();
                  }}
                >
                  Retry search
                </Button>
              </div>
            ) : schemes.length === 0 ? (
              <p className="rounded-lg border border-border-warm bg-cream-subtle px-4 py-6 text-center text-xs text-muted">
                No mutual fund schemes found for “{query}”. Try a broader fund name, AMC, or 6-digit AMFI code.
              </p>
            ) : (
              <ul className="divide-y divide-border-warm rounded-lg border border-border-warm">
                {schemes.map((scheme, idx) => {
                  const flatIdx = matchingTools.length + idx;
                  const isActive = activeIndex === flatIdx;
                  return (
                    <li
                      key={scheme.schemeCode}
                      id={`scheme-${scheme.schemeCode}`}
                      role="option"
                      aria-selected={isActive}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          navigateToEntry({
                            kind: 'scheme',
                            id: `scheme-${scheme.schemeCode}`,
                            to: `/mutual-funds/${scheme.schemeCode}`,
                            scheme,
                          })
                        }
                        onMouseEnter={() => setActiveIndex(flatIdx)}
                        className={cn(
                          'flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors',
                          isActive ? 'bg-cream' : 'hover:bg-cream'
                        )}
                      >
                        <div className="min-w-0">
                          <span className="block truncate text-sm font-medium text-ink">
                            {scheme.fullName}
                          </span>
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted">
                            <span className="truncate">{scheme.fundHouse}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono text-[11px] tabular-nums">
                              #{scheme.schemeCode}
                            </span>
                            {scheme.plan !== 'Unknown' ? (
                              <span
                                className={cn(
                                  'rounded border px-1.5 py-0.2 text-[10px] font-medium',
                                  scheme.plan === 'Direct'
                                    ? 'border-forest/30 bg-forest/5 text-forest'
                                    : 'border-border-warm bg-cream-subtle text-muted-strong'
                                )}
                              >
                                {scheme.plan}
                              </span>
                            ) : null}
                            {scheme.option !== 'Unknown' ? (
                              <span className="rounded border border-border-warm px-1.5 py-0.2 text-[10px] font-medium text-muted-strong">
                                {scheme.option}
                              </span>
                            ) : null}
                          </div>
                        </div>
                        <div className="shrink-0 text-right">
                          <span className="block text-xs font-semibold text-ink tabular-nums">
                            {scheme.latestNav !== null ? formatNav(scheme.latestNav) : 'View'}
                          </span>
                          {scheme.latestNavDate ? (
                            <span className="block text-[10px] text-muted tabular-nums">
                              {formatDisplayDate(scheme.latestNavDate)}
                            </span>
                          ) : null}
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}
