import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, ArrowUpDown, RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import {
  Button,
  EmptyState,
  ErrorState,
  LiveSearchDropdown,
  Pagination,
  Select,
  TableSkeleton,
} from '@/components/ui';
import { queryKeys } from '@/api/queryKeys';
import { fetchMfDirectory, searchMfSchemes } from '@/services/mfApiService';
import { useDebounce } from '@/hooks/useDebounce';
import { formatNav } from '@/utils/currency';
import { formatDisplayDate } from '@/utils/date';
import { cn } from '@/utils/cn';
import type { DirectoryQueryParams, DirectoryScheme } from '@/types';

const PAGE_SIZE = 20;

type SortField = NonNullable<DirectoryQueryParams['sortBy']>;
type SortDir = NonNullable<DirectoryQueryParams['dir']>;

const VALID_SORT_FIELDS: SortField[] = [
  'schemeName',
  'fundHouse',
  'schemeCode',
  'latestNav',
  'latestNavDate',
];

function parseSortField(raw: string | null): SortField {
  if (raw && VALID_SORT_FIELDS.includes(raw as SortField)) {
    return raw as SortField;
  }
  return 'schemeName';
}

export function SchemeExplorerPanel() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const urlQ = searchParams.get('q') ?? '';
  const fundHouse = searchParams.get('fundHouse') ?? 'All';
  const assetClass = searchParams.get('assetClass') ?? 'All';
  const category = searchParams.get('category') ?? 'All';
  const subCategory = searchParams.get('subCategory') ?? 'All';
  const plan = searchParams.get('plan') ?? 'All';
  const option = searchParams.get('option') ?? 'All';
  const sortBy = parseSortField(searchParams.get('sortBy'));
  const sortDir: SortDir = searchParams.get('dir') === 'desc' ? 'desc' : 'asc';
  const page = Math.max(1, Number.parseInt(searchParams.get('page') ?? '1', 10) || 1);

  const [searchInput, setSearchInput] = useState(urlQ);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const debouncedSearch = useDebounce(searchInput, 250);
  const debouncedSuggestions = useDebounce(searchInput, 200);

  const { data: liveMatches, isFetching: isSearchingLive } = useQuery({
    queryKey: queryKeys.mutualFunds.search(debouncedSuggestions, 10),
    queryFn: () => searchMfSchemes(debouncedSuggestions, 10),
    staleTime: 5 * 60 * 1000,
  });

  const suggestionItems = useMemo(() => {
    const items = liveMatches?.items ?? [];
    return items.slice(0, 8);
  }, [liveMatches?.items]);

  // Sync external URL changes (e.g. clicking a category shortcut or SearchModal "View all")
  useEffect(() => {
    setSearchInput(urlQ);
  }, [urlQ]);

  const updateParams = (updates: Record<string, string | null>, resetPage = true) => {
    const next = new URLSearchParams(searchParams);
    for (const [key, value] of Object.entries(updates)) {
      if (!value || value === 'All') {
        next.delete(key);
      } else {
        next.set(key, value);
      }
    }
    if (resetPage) {
      next.delete('page');
    }
    setSearchParams(next, { replace: true });
  };

  // Push debounced search into URL params
  useEffect(() => {
    if (debouncedSearch.trim() === urlQ.trim()) return;
    updateParams({ q: debouncedSearch.trim() || null }, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch]);

  const queryParams: DirectoryQueryParams = {
    q: urlQ,
    fundHouse,
    assetClass,
    category,
    subCategory,
    plan,
    option,
    sortBy,
    dir: sortDir,
    page,
    pageSize: PAGE_SIZE,
  };

  const { data, isLoading, isFetching, isError, error, refetch } = useQuery({
    queryKey: queryKeys.mutualFunds.directory(queryParams),
    queryFn: () => fetchMfDirectory(queryParams),
    placeholderData: keepPreviousData,
    staleTime: 10 * 60 * 1000,
  });

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const safePage = data?.page ?? page;
  const facets = data?.facets;

  const activeChips = useMemo(() => {
    const chips: { key: string; label: string; onRemove: () => void }[] = [];
    if (urlQ.trim()) {
      chips.push({
        key: 'q',
        label: `Search: "${urlQ.trim()}"`,
        onRemove: () => {
          setSearchInput('');
          updateParams({ q: null });
        },
      });
    }
    if (fundHouse !== 'All') {
      chips.push({
        key: 'fundHouse',
        label: `AMC: ${fundHouse}`,
        onRemove: () => updateParams({ fundHouse: null }),
      });
    }
    if (assetClass !== 'All') {
      chips.push({
        key: 'assetClass',
        label: `Asset Class: ${assetClass}`,
        onRemove: () => updateParams({ assetClass: null, category: null, subCategory: null }),
      });
    }
    if (category !== 'All') {
      chips.push({
        key: 'category',
        label: `Category: ${category}`,
        onRemove: () => updateParams({ category: null, subCategory: null }),
      });
    }
    if (subCategory !== 'All') {
      chips.push({
        key: 'subCategory',
        label: `Subcategory: ${subCategory}`,
        onRemove: () => updateParams({ subCategory: null }),
      });
    }
    if (plan !== 'All') {
      chips.push({
        key: 'plan',
        label: `Plan: ${plan}`,
        onRemove: () => updateParams({ plan: null }),
      });
    }
    if (option !== 'All') {
      chips.push({
        key: 'option',
        label: `Option: ${option}`,
        onRemove: () => updateParams({ option: null }),
      });
    }
    return chips;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlQ, fundHouse, assetClass, category, subCategory, plan, option]);

  const resetFilters = () => {
    setSearchInput('');
    setSearchParams(new URLSearchParams(), { replace: true });
  };

  const handleSort = (field: SortField) => {
    if (sortBy === field) {
      updateParams({ sortBy: field, dir: sortDir === 'asc' ? 'desc' : 'asc' }, false);
    } else {
      updateParams(
        {
          sortBy: field,
          dir: field === 'latestNav' || field === 'latestNavDate' ? 'desc' : 'asc',
        },
        false
      );
    }
  };

  const renderSortIcon = (field: SortField) => {
    if (sortBy !== field) {
      return <ArrowUpDown className="h-3.5 w-3.5 text-muted/70" aria-hidden="true" />;
    }
    return sortDir === 'asc' ? (
      <ArrowUp className="h-3.5 w-3.5 text-forest" aria-hidden="true" />
    ) : (
      <ArrowDown className="h-3.5 w-3.5 text-forest" aria-hidden="true" />
    );
  };

  const fundHouseOptions = useMemo(
    () => [
      { value: 'All', label: 'All fund houses' },
      ...(facets?.fundHouses ?? []).map((fh) => ({ value: fh, label: fh })),
    ],
    [facets?.fundHouses]
  );

  const assetClassOptions = useMemo(
    () => [
      { value: 'All', label: 'All asset classes' },
      ...(facets?.assetClasses ?? []).map((ac) => ({ value: ac, label: ac })),
    ],
    [facets?.assetClasses]
  );

  const categoryOptions = useMemo(
    () => [
      { value: 'All', label: 'All categories' },
      ...(facets?.categories ?? []).map((c) => ({ value: c, label: c })),
    ],
    [facets?.categories]
  );

  const subCategoryOptions = useMemo(
    () => [
      { value: 'All', label: 'All subcategories' },
      ...(facets?.subCategories ?? []).map((sc) => ({ value: sc, label: sc })),
    ],
    [facets?.subCategories]
  );

  const planOptions = useMemo(
    () => [
      { value: 'All', label: 'All plans' },
      ...(facets?.plans ?? ['Direct', 'Regular']).map((p) => ({
        value: p,
        label: `${p} Plan`,
      })),
    ],
    [facets?.plans]
  );

  const optionOptions = useMemo(
    () => [
      { value: 'All', label: 'All options' },
      ...(facets?.options ?? ['Growth', 'IDCW']).map((o) => ({ value: o, label: o })),
    ],
    [facets?.options]
  );

  const startIdx = total === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const endIdx = Math.min(total, safePage * PAGE_SIZE);

  return (
    <div className="space-y-5">
      {/* Filter Card */}
      <div className="rounded-xl border border-border-warm bg-surface p-4 sm:p-5 space-y-4">
        <div className="flex flex-col gap-3 md:grid md:grid-cols-2 lg:grid-cols-4">
          <div className="flex items-end gap-2 md:col-span-2 lg:col-span-2">
            <LiveSearchDropdown<DirectoryScheme>
              className="flex-1 min-w-0"
              label="Search schemes"
              value={searchInput}
              onChange={(val) => setSearchInput(val)}
              onClear={() => updateParams({ q: null })}
              onSubmit={(raw) => updateParams({ q: raw.trim() || null }, true)}
              placeholder="Name, AMC, or AMFI code"
              clearLabel="Clear scheme search"
              items={suggestionItems}
              isLoading={isSearchingLive}
              loadingMessage="Searching AMFI directory..."
              emptyMessage={`No matching schemes found for “${searchInput.trim() || 'popular'}”.`}
              getItemKey={(scheme) => scheme.schemeCode}
              onSelect={(scheme) => navigate(`/mutual-funds/${scheme.schemeCode}`)}
              header={
                searchInput.trim()
                  ? `Quick jump (${liveMatches?.total?.toLocaleString('en-IN') ?? suggestionItems.length} matches)`
                  : 'Popular AMFI mutual fund schemes'
              }
              renderItem={(scheme) => (
                <>
                  <div className="min-w-0">
                    <span className="block truncate text-sm font-medium text-ink">
                      {scheme.fullName}
                    </span>
                    <span className="mt-0.5 block truncate text-[11px] text-muted">
                      {scheme.fundHouse} · {scheme.subCategory} · #{scheme.schemeCode}
                    </span>
                  </div>
                  <span className="shrink-0 text-xs font-semibold text-forest tabular-nums">
                    {scheme.latestNav !== null ? formatNav(scheme.latestNav) : 'View'}
                  </span>
                </>
              )}
            />
            <button
              type="button"
              onClick={() => setMobileFiltersOpen((prev) => !prev)}
              aria-expanded={mobileFiltersOpen}
              aria-controls="mobile-directory-filters"
              className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border border-border-warm bg-cream-subtle px-3 text-xs font-semibold text-ink hover:border-forest/40 md:hidden"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-forest" aria-hidden="true" />
              <span>Filters</span>
              {activeChips.filter((c) => c.key !== 'q').length > 0 ? (
                <span className="rounded bg-forest px-1.5 py-0.5 text-[10px] text-surface tabular-nums">
                  {activeChips.filter((c) => c.key !== 'q').length}
                </span>
              ) : null}
            </button>
          </div>

          <div
            id="mobile-directory-filters"
            className={cn(
              mobileFiltersOpen ? 'grid' : 'hidden',
              'grid-cols-1 gap-3 sm:grid-cols-2 md:contents'
            )}
          >
            <Select
              label="Fund house (AMC)"
              value={fundHouse}
              onChange={(event) => updateParams({ fundHouse: event.target.value })}
              options={fundHouseOptions}
            />

            <Select
              label="Asset class"
              value={assetClass}
              onChange={(event) =>
                updateParams({
                  assetClass: event.target.value,
                  category: null,
                  subCategory: null,
                })
              }
              options={assetClassOptions}
            />
          </div>
        </div>

        <div
          className={cn(
            mobileFiltersOpen ? 'grid' : 'hidden',
            'grid-cols-1 gap-3 sm:grid-cols-2 md:grid lg:grid-cols-4'
          )}
        >
          <Select
            label="Category"
            value={category}
            onChange={(event) =>
              updateParams({ category: event.target.value, subCategory: null })
            }
            options={categoryOptions}
          />

          <Select
            label="Subcategory"
            value={subCategory}
            onChange={(event) => updateParams({ subCategory: event.target.value })}
            options={subCategoryOptions}
          />

          <Select
            label="Plan"
            value={plan}
            onChange={(event) => updateParams({ plan: event.target.value })}
            options={planOptions}
          />

          <Select
            label="Option"
            value={option}
            onChange={(event) => updateParams({ option: event.target.value })}
            options={optionOptions}
          />
        </div>

        {/* Active filter chips */}
        {activeChips.length > 0 ? (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {activeChips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={chip.onRemove}
                aria-label={`Remove filter ${chip.label}`}
                className="inline-flex items-center gap-1.5 rounded-md border border-forest/25 bg-forest/5 px-2.5 py-1 text-xs font-medium text-forest hover:bg-forest/10 transition-colors"
              >
                <span className="max-w-[240px] truncate">{chip.label}</span>
                <X className="h-3 w-3 shrink-0" aria-hidden="true" />
              </button>
            ))}
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-muted-strong hover:text-forest transition-colors"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              <span>Reset filters</span>
            </button>
          </div>
        ) : null}

        {/* Provenance & mobile sort bar */}
        <div className="flex flex-col gap-3 border-t border-border-warm pt-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-muted">
            {data ? (
              <>
                Showing{' '}
                <span className="font-semibold text-ink tabular-nums">
                  {total === 0 ? '0' : `${startIdx.toLocaleString('en-IN')}–${endIdx.toLocaleString('en-IN')}`}
                </span>{' '}
                of{' '}
                <span className="font-semibold text-ink tabular-nums">
                  {total.toLocaleString('en-IN')}
                </span>{' '}
                schemes
                {data.latestDate ? ` · As of ${formatDisplayDate(data.latestDate)}` : ''}
                {' · Source: AMFI NAVAll.txt'}
                {data.isStale ? ' (cached copy)' : ''}
              </>
            ) : (
              'Loading official AMFI mutual fund directory...'
            )}
          </p>

          <div className="flex items-center gap-2 md:hidden">
            <Select
              aria-label="Sort schemes"
              value={`${sortBy}:${sortDir}`}
              onChange={(event) => {
                const [f, d] = event.target.value.split(':');
                updateParams({ sortBy: f, dir: d }, false);
              }}
              options={[
                { value: 'schemeName:asc', label: 'Sort: Name (A–Z)' },
                { value: 'schemeName:desc', label: 'Sort: Name (Z–A)' },
                { value: 'latestNav:desc', label: 'Sort: Highest NAV' },
                { value: 'latestNav:asc', label: 'Sort: Lowest NAV' },
                { value: 'latestNavDate:desc', label: 'Sort: Latest Date' },
                { value: 'fundHouse:asc', label: 'Sort: Fund House' },
              ]}
            />
          </div>

          {activeChips.length === 0 ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={resetFilters}
              className="hidden md:inline-flex"
              disabled={sortBy === 'schemeName' && sortDir === 'asc'}
            >
              Reset sort
            </Button>
          ) : null}
        </div>
      </div>

      {/* Results Area */}
      {isLoading ? (
        <TableSkeleton rows={8} />
      ) : isError ? (
        <ErrorState
          message={
            error instanceof Error
              ? error.message
              : 'Could not load the live AMFI mutual fund directory.'
          }
          onRetry={() => {
            void refetch();
          }}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title="No schemes match these filters"
          description="Try broadening your search keyword or clearing one of the AMC, category, plan, or option filters."
          action={
            <Button variant="secondary" size="sm" onClick={resetFilters}>
              Reset filters
            </Button>
          }
        />
      ) : (
        <div className={cn('space-y-4 transition-opacity', isFetching && 'opacity-70')}>
          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto rounded-xl border border-border-warm bg-surface">
            <table className="w-full border-collapse text-left text-sm">
              <caption className="sr-only">
                Live AMFI mutual fund scheme directory with latest NAV and dates
              </caption>
              <thead className="border-b border-border-warm bg-cream-subtle text-xs font-semibold text-muted-strong">
                <tr>
                  <th className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => handleSort('schemeName')}
                      className="inline-flex items-center gap-1.5 hover:text-forest transition-colors"
                    >
                      <span>Scheme Name</span>
                      {renderSortIcon('schemeName')}
                    </button>
                  </th>
                  <th className="px-4 py-3 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleSort('schemeCode')}
                      className="inline-flex items-center gap-1.5 hover:text-forest transition-colors"
                    >
                      <span>Code</span>
                      {renderSortIcon('schemeCode')}
                    </button>
                  </th>
                  <th className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => handleSort('fundHouse')}
                      className="inline-flex items-center gap-1.5 hover:text-forest transition-colors"
                    >
                      <span>Fund House</span>
                      {renderSortIcon('fundHouse')}
                    </button>
                  </th>
                  <th className="px-4 py-3 whitespace-nowrap">Plan / Option</th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleSort('latestNav')}
                      className="inline-flex items-center gap-1.5 hover:text-forest transition-colors"
                    >
                      <span>Latest NAV</span>
                      {renderSortIcon('latestNav')}
                    </button>
                  </th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleSort('latestNavDate')}
                      className="inline-flex items-center gap-1.5 hover:text-forest transition-colors"
                    >
                      <span>NAV Date</span>
                      {renderSortIcon('latestNavDate')}
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-warm">
                {items.map((scheme: DirectoryScheme) => (
                  <tr
                    key={scheme.schemeCode}
                    className="hover:bg-cream-subtle/70 transition-colors"
                  >
                    <td className="px-4 py-3.5 max-w-[360px]">
                      <Link
                        to={`/mutual-funds/${scheme.schemeCode}`}
                        className="font-medium text-forest hover:underline leading-snug block"
                      >
                        {scheme.fullName}
                      </Link>
                      <p className="mt-0.5 text-xs text-muted truncate">
                        {scheme.assetClass} · {scheme.subCategory}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-muted-strong tabular-nums whitespace-nowrap">
                      {scheme.schemeCode}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-ink max-w-[200px] truncate">
                      {scheme.fundHouse}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={cn(
                            'rounded border px-1.5 py-0.5 text-[11px] font-medium',
                            scheme.plan === 'Direct'
                              ? 'border-forest/30 bg-forest/5 text-forest'
                              : 'border-border-warm bg-cream-subtle text-muted-strong'
                          )}
                        >
                          {scheme.plan}
                        </span>
                        <span className="rounded border border-border-warm px-1.5 py-0.5 text-[11px] text-muted-strong">
                          {scheme.option}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-right font-medium text-ink tabular-nums whitespace-nowrap">
                      {scheme.latestNav !== null ? formatNav(scheme.latestNav) : 'N.A.'}
                    </td>
                    <td className="px-4 py-3.5 text-right text-xs text-muted tabular-nums whitespace-nowrap">
                      {scheme.latestNavDate ? formatDisplayDate(scheme.latestNavDate) : 'N/A'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Card Grid */}
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {items.map((scheme: DirectoryScheme) => (
              <Link
                key={scheme.schemeCode}
                to={`/mutual-funds/${scheme.schemeCode}`}
                className="block rounded-xl border border-border-warm bg-surface p-4 hover:border-forest/40 transition-colors"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold leading-snug text-forest">
                      {scheme.fullName}
                    </h3>
                    <p className="mt-1 text-xs text-muted truncate">{scheme.fundHouse}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <span className="block text-sm font-semibold text-ink tabular-nums">
                      {scheme.latestNav !== null ? formatNav(scheme.latestNav) : 'N.A.'}
                    </span>
                    <span className="block text-[11px] text-muted tabular-nums">
                      {scheme.latestNavDate ? formatDisplayDate(scheme.latestNavDate) : 'N/A'}
                    </span>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border-warm pt-2.5 text-[11px]">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={cn(
                        'rounded border px-1.5 py-0.5 font-medium',
                        scheme.plan === 'Direct'
                          ? 'border-forest/30 bg-forest/5 text-forest'
                          : 'border-border-warm bg-cream-subtle text-muted-strong'
                      )}
                    >
                      {scheme.plan}
                    </span>
                    <span className="rounded border border-border-warm px-1.5 py-0.5 text-muted-strong">
                      {scheme.option}
                    </span>
                    <span className="text-muted truncate max-w-[140px]">{scheme.assetClass}</span>
                  </div>
                  <span className="font-mono text-muted tabular-nums">#{scheme.schemeCode}</span>
                </div>
              </Link>
            ))}
          </div>

          <Pagination
            page={safePage}
            pageSize={PAGE_SIZE}
            totalItems={total}
            onPageChange={(nextPage) => {
              updateParams({ page: String(nextPage) }, false);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />

          <p className="text-[11px] leading-relaxed text-muted">
            Directory metadata and latest NAVs are sourced from official AMFI NAVAll.txt. AUM, expense ratios, fund managers, and benchmark indices are not supplied by AMFI NAVAll.txt or MFapi.in.
          </p>
        </div>
      )}
    </div>
  );
}
