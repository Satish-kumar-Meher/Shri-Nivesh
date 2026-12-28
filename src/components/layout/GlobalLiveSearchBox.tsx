import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight } from 'lucide-react';
import { LiveSearchDropdown } from '@/components/ui/LiveSearchDropdown';
import { queryKeys } from '@/api/queryKeys';
import { searchMfSchemes } from '@/services/mfApiService';
import { CALCULATOR_MODULES, RESEARCH_MODULES } from '@/config/navigation';
import { useDebounce } from '@/hooks/useDebounce';
import { formatNav } from '@/utils/currency';
import type { DirectoryScheme } from '@/types';

type GlobalMatch =
  | { kind: 'tool'; key: string; to: string; title: string; subtitle: string; badge: string }
  | { kind: 'scheme'; key: string; to: string; scheme: DirectoryScheme };

export interface GlobalLiveSearchBoxProps {
  placeholder?: string;
  ariaLabel?: string;
  inputClassName?: string;
  className?: string;
  includeTools?: boolean;
  showSlashHint?: boolean;
}

export function GlobalLiveSearchBox({
  placeholder = 'Search schemes, AMFI codes, calculators, or research tools...',
  ariaLabel = 'Search mutual fund schemes, calculators, or research tools',
  inputClassName,
  className,
  includeTools = true,
  showSlashHint = false,
}: GlobalLiveSearchBoxProps) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const debounced = useDebounce(query, 200);

  const { data, isFetching } = useQuery({
    queryKey: queryKeys.mutualFunds.search(debounced, 8),
    queryFn: () => searchMfSchemes(debounced, 8),
    staleTime: 5 * 60 * 1000,
  });

  const toolMatches = useMemo<GlobalMatch[]>(() => {
    if (!includeTools) return [];
    const q = debounced.trim().toLowerCase();
    if (!q) return [];
    return [...RESEARCH_MODULES, ...CALCULATOR_MODULES]
      .filter(
        (m) =>
          m.title.toLowerCase().includes(q) ||
          m.description.toLowerCase().includes(q) ||
          m.group.toLowerCase().includes(q)
      )
      .slice(0, 3)
      .map((m) => ({
        kind: 'tool',
        key: `tool-${m.to}`,
        to: m.to,
        title: m.title,
        subtitle: m.group,
        badge: m.to.startsWith('/calculators') ? 'Tool' : 'Research',
      }));
  }, [debounced, includeTools]);

  const items = useMemo<GlobalMatch[]>(() => {
    const schemes: GlobalMatch[] = (data?.items ?? []).slice(0, 6).map((scheme) => ({
      kind: 'scheme',
      key: `scheme-${scheme.schemeCode}`,
      to: `/mutual-funds/${scheme.schemeCode}`,
      scheme,
    }));
    return [...toolMatches, ...schemes];
  }, [data?.items, toolMatches]);

  const handleSelect = (item: GlobalMatch) => {
    setQuery('');
    navigate(item.to);
  };

  const handleSubmit = (raw: string) => {
    const q = raw.trim();
    if (!q) return;
    navigate(`/mutual-funds?q=${encodeURIComponent(q)}`);
  };

  return (
    <LiveSearchDropdown<GlobalMatch>
      className={className}
      ariaLabel={ariaLabel}
      placeholder={placeholder}
      value={query}
      onChange={setQuery}
      items={items}
      isLoading={isFetching}
      loadingMessage="Searching AMFI directory..."
      emptyMessage={`No matching schemes or tools found for “${query.trim() || 'popular'}”.`}
      getItemKey={(item) => item.key}
      onSelect={handleSelect}
      onSubmit={handleSubmit}
      inputClassName={inputClassName}
      trailingHint={
        showSlashHint ? (
          <span className="hidden sm:inline font-mono text-[11px] text-muted border border-border-warm rounded px-1.5 py-0.5">
            /
          </span>
        ) : undefined
      }
      header={
        query.trim()
          ? `Live matches${data?.total ? ` (${data.total.toLocaleString('en-IN')} schemes)` : ''}`
          : 'Popular AMFI mutual fund schemes'
      }
      footer={
        query.trim() ? (
          <button
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => handleSubmit(query)}
            className="inline-flex items-center gap-1 font-medium text-forest hover:underline cursor-pointer"
          >
            <span>See all results for “{query.trim()}” in directory</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        ) : null
      }
      renderItem={(item) =>
        item.kind === 'tool' ? (
          <>
            <div className="min-w-0">
              <span className="block truncate text-sm font-medium text-ink">{item.title}</span>
              <span className="mt-0.5 block truncate text-[11px] text-muted">
                {item.badge} · {item.subtitle}
              </span>
            </div>
            <ArrowRight className="h-3.5 w-3.5 shrink-0 text-forest" aria-hidden="true" />
          </>
        ) : (
          <>
            <div className="min-w-0">
              <span className="block truncate text-sm font-medium text-ink">
                {item.scheme.fullName}
              </span>
              <span className="mt-0.5 block truncate text-[11px] text-muted">
                {item.scheme.fundHouse} · {item.scheme.subCategory} · #{item.scheme.schemeCode}
              </span>
            </div>
            <span className="shrink-0 text-xs font-semibold text-forest tabular-nums">
              {item.scheme.latestNav !== null ? formatNav(item.scheme.latestNav) : 'View'}
            </span>
          </>
        )
      }
    />
  );
}
