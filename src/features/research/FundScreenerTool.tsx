import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Download, FileDown, RotateCcw } from 'lucide-react';
import {
  Button,
  EmptyState,
  ErrorState,
  Input,
  LiveSearchDropdown,
  Pagination,
  Select,
  TableSkeleton,
} from '@/components/ui';
import { ResearchToolShell } from './ResearchToolShell';
import { queryKeys } from '@/api/queryKeys';
import { fetchBatchSchemeMetrics, fetchMfDirectory, searchMfSchemes } from '@/services/mfApiService';
import { useDebounce } from '@/hooks/useDebounce';
import { downloadCsvFile } from '@/utils/researchMath';
import { generateShriNiveshPdf } from '@/utils/shriNiveshPdf';
import { formatNav, formatPercent } from '@/utils/currency';
import { formatDisplayDate } from '@/utils/date';
import { cn } from '@/utils/cn';
import type { DirectoryScheme, SchemeMetricsSummary } from '@/types';

const PAGE_SIZE = 15;

type SortMetric =
  | 'schemeName'
  | 'return1YPct'
  | 'cagr3YPct'
  | 'cagr5YPct'
  | 'volatilityPct'
  | 'maxDrawdownPct'
  | 'consistency3YPosPct'
  | 'trackRecordYears';

export function FundScreenerTool() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const urlQ = searchParams.get('q') ?? '';
  const assetClass = searchParams.get('assetClass') ?? 'Equity';
  const subCategory = searchParams.get('subCategory') ?? 'All';
  const fundHouse = searchParams.get('fundHouse') ?? 'All';
  const plan = searchParams.get('plan') ?? 'Direct';
  const option = searchParams.get('option') ?? 'Growth';
  const minYears = Number.parseFloat(searchParams.get('minYears') ?? '0') || 0;
  const min3YCagr = searchParams.get('min3Y') ?? '';
  const page = Math.max(1, Number.parseInt(searchParams.get('page') ?? '1', 10) || 1);

  const [searchInput, setSearchInput] = useState(urlQ);
  const [sortKey, setSortKey] = useState<SortMetric>('cagr3YPct');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const debouncedQ = useDebounce(searchInput, 250);
  const debouncedSuggestions = useDebounce(searchInput, 200);

  const { data: liveMatches, isFetching: isSearchingLive } = useQuery({
    queryKey: queryKeys.mutualFunds.search(debouncedSuggestions, 12),
    queryFn: () => searchMfSchemes(debouncedSuggestions, 12),
    staleTime: 5 * 60 * 1000,
  });

  const suggestionItems = useMemo(() => {
    const items = liveMatches?.items ?? [];
    if (!debouncedSuggestions.trim()) {
      return items.slice(0, 8);
    }
    return items
      .filter((s) => {
        if (plan !== 'All' && s.plan !== plan) return false;
        if (option !== 'All' && s.option !== option) return false;
        return true;
      })
      .slice(0, 8);
  }, [liveMatches?.items, debouncedSuggestions, plan, option]);

  const updateParam = (updates: Record<string, string | null>, resetPage = true) => {
    const next = new URLSearchParams(searchParams);
    for (const [k, v] of Object.entries(updates)) {
      if (!v || v === 'All') next.delete(k);
      else next.set(k, v);
    }
    if (resetPage) next.delete('page');
    setSearchParams(next, { replace: true });
  };

  const directoryParams = {
    q: debouncedQ,
    assetClass,
    subCategory,
    fundHouse,
    plan,
    option,
    sortBy: 'schemeName' as const,
    dir: 'asc' as const,
    page,
    pageSize: PAGE_SIZE,
  };

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: queryKeys.mutualFunds.directory(directoryParams),
    queryFn: () => fetchMfDirectory(directoryParams),
    placeholderData: keepPreviousData,
    staleTime: 10 * 60 * 1000,
  });

  const pageSchemes = data?.items ?? [];
  const pageCodes = pageSchemes.map((s) => s.schemeCode);

  const metricsQuery = useQuery({
    queryKey: ['mutual-funds', 'batch-metrics', pageCodes.join(',')],
    queryFn: () => fetchBatchSchemeMetrics(pageCodes),
    enabled: pageCodes.length > 0,
    staleTime: 30 * 60 * 1000,
  });

  const metricsMap = metricsQuery.data?.metrics ?? {};

  const enrichedRows = useMemo(() => {
    const min3 = min3YCagr !== '' ? Number.parseFloat(min3YCagr) : null;
    const rows = pageSchemes
      .map((scheme: DirectoryScheme) => ({
        scheme,
        metric: (metricsMap[scheme.schemeCode] ?? null) as SchemeMetricsSummary | null,
      }))
      .filter((row) => {
        if (minYears > 0 && row.metric?.status === 'ok') {
          if ((row.metric.trackRecordYears ?? 0) < minYears) return false;
        }
        if (min3 !== null && Number.isFinite(min3) && row.metric?.status === 'ok') {
          if (row.metric.cagr3YPct === null || row.metric.cagr3YPct < min3) return false;
        }
        return true;
      });

    const dir = sortDir === 'desc' ? -1 : 1;
    rows.sort((a, b) => {
      if (sortKey === 'schemeName') {
        return a.scheme.fullName.localeCompare(b.scheme.fullName) * dir;
      }
      const av = a.metric?.[sortKey] ?? null;
      const bv = b.metric?.[sortKey] ?? null;
      if (av === null && bv === null) return 0;
      if (av === null) return 1; // Always push incomplete/unavailable to bottom
      if (bv === null) return -1;
      return (av - bv) * dir;
    });

    return rows;
  }, [pageSchemes, metricsMap, sortKey, sortDir, minYears, min3YCagr]);

  const toggleSort = (field: SortMetric) => {
    if (sortKey === field) {
      setSortDir((prev) => (prev === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortKey(field);
      setSortDir(field === 'schemeName' || field === 'volatilityPct' ? 'asc' : 'desc');
    }
  };

  const resetAll = () => {
    setSearchInput('');
    setSearchParams(new URLSearchParams(), { replace: true });
    setSortKey('cagr3YPct');
    setSortDir('desc');
  };

  const handleExportCsv = () => {
    downloadCsvFile(
      'shrinivesh-screener.csv',
      [
        'Scheme Code',
        'Scheme Name',
        'Fund House',
        'Asset Class',
        'Subcategory',
        'Plan',
        'Option',
        'Latest NAV',
        'NAV Date',
        'Track Record (Yrs)',
        '1Y Return %',
        '3Y CAGR %',
        '5Y CAGR %',
        'Ann. Volatility %',
        'Max Drawdown %',
        '3Y Positive Rolling %',
      ],
      enrichedRows.map(({ scheme, metric }) => [
        scheme.schemeCode,
        scheme.fullName,
        scheme.fundHouse,
        scheme.assetClass,
        scheme.subCategory,
        scheme.plan,
        scheme.option,
        scheme.latestNav?.toFixed(4) ?? '',
        scheme.latestNavDate ?? '',
        metric?.trackRecordYears?.toFixed(1) ?? '',
        metric?.return1YPct?.toFixed(2) ?? '',
        metric?.cagr3YPct?.toFixed(2) ?? '',
        metric?.cagr5YPct?.toFixed(2) ?? '',
        metric?.volatilityPct?.toFixed(2) ?? '',
        metric?.maxDrawdownPct?.toFixed(2) ?? '',
        metric?.consistency3YPosPct?.toFixed(1) ?? '',
      ])
    );
  };

  const handleExportPdf = () => {
    if (enrichedRows.length === 0) return;
    void generateShriNiveshPdf({
      fileName: 'shrinivesh-screener.pdf',
      eyebrow: 'Research Tool · Multi-Filter Screening',
      reportTitle: 'Mutual Fund Screener Report',
      reportSubtitle: `${enrichedRows.length} schemes on current page`,
      sections: [
        {
          type: 'table',
          title: 'Screened Schemes',
          headers: [
            'Scheme Name',
            'Category',
            'Latest NAV',
            '1Y %',
            '3Y CAGR',
            '5Y CAGR',
            'Vol %',
            'Max DD %',
          ],
          rows: enrichedRows.map(({ scheme, metric }) => [
            scheme.fullName,
            `${scheme.assetClass} · ${scheme.subCategory}`,
            scheme.latestNav !== null ? scheme.latestNav.toFixed(2) : 'N/A',
            metric?.return1YPct !== null && metric?.return1YPct !== undefined ? `${metric.return1YPct.toFixed(2)}%` : 'N/A',
            metric?.cagr3YPct !== null && metric?.cagr3YPct !== undefined ? `${metric.cagr3YPct.toFixed(2)}%` : 'N/A',
            metric?.cagr5YPct !== null && metric?.cagr5YPct !== undefined ? `${metric.cagr5YPct.toFixed(2)}%` : 'N/A',
            metric?.volatilityPct !== null && metric?.volatilityPct !== undefined ? `${metric.volatilityPct.toFixed(2)}%` : 'N/A',
            metric?.maxDrawdownPct !== null && metric?.maxDrawdownPct !== undefined ? `${metric.maxDrawdownPct.toFixed(2)}%` : 'N/A',
          ]),
        },
      ],
      notes: ['Data source: AMFI NAVAll.txt directory + MFapi.in daily NAV metrics.'],
    });
  };

  const facets = data?.facets;

  return (
    <ResearchToolShell
      eyebrow="Research Tool · Multi-Filter Screening"
      title="Fund screener"
      description="Screen official AMFI-listed mutual funds by asset class, subcategory, AMC, plan, option, track record, trailing CAGR, volatility, drawdown, and 3-year rolling consistency — computed live from real NAV histories."
      dataSourceLabel="AMFI NAVAll.txt directory + server-cached MFapi.in daily NAV metrics"
      headerActions={
        <>
          <Button variant="secondary" size="sm" onClick={handleExportCsv} disabled={enrichedRows.length === 0}>
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Export CSV</span>
          </Button>
          <Button variant="secondary" size="sm" onClick={handleExportPdf} disabled={enrichedRows.length === 0}>
            <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Download PDF</span>
          </Button>
        </>
      }
      methodologyPoints={[
        'Returns (1Y, 3Y CAGR, 5Y CAGR), annualized volatility (daily std dev × √252), maximum drawdown, and 3-year positive rolling consistency are computed server-side from verified ascending MFapi.in NAV series.',
        'Metrics are enriched in bounded batches per visible page (15 schemes) and cached server-side to respect upstream API rate limits.',
        'Sorting automatically places schemes lacking sufficient history at the bottom so incomplete measurements are never ranked above complete records.',
      ]}
      assumptions={[
        'Minimum track-record and minimum 3Y CAGR filters apply once the current page metrics finish computing.',
      ]}
    >
      {/* Filters */}
      <div className="rounded-xl border border-border-warm bg-surface p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <LiveSearchDropdown<DirectoryScheme>
            className="sm:col-span-2"
            label="Search scheme or AMC"
            value={searchInput}
            onChange={(val) => setSearchInput(val)}
            onClear={() => updateParam({ q: null })}
            onSubmit={(raw) => updateParam({ q: raw.trim() || null })}
            placeholder="Name, AMC, or AMFI code"
            clearLabel="Clear screener search"
            items={suggestionItems}
            isLoading={isSearchingLive}
            loadingMessage="Searching AMFI directory..."
            emptyMessage={`No matching ${plan !== 'All' ? `${plan} ` : ''}schemes found for “${searchInput.trim() || 'popular'}”.`}
            getItemKey={(scheme) => scheme.schemeCode}
            onSelect={(scheme) => navigate(`/mutual-funds/${scheme.schemeCode}`)}
            header={
              searchInput.trim()
                ? `Quick jump (${suggestionItems.length} matching)`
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

          <Select
            label="Asset class"
            value={assetClass}
            onChange={(e) => updateParam({ assetClass: e.target.value, subCategory: null })}
            options={[
              { value: 'All', label: 'All asset classes' },
              ...(facets?.assetClasses ?? ['Equity', 'Debt', 'Hybrid', 'Index & ETF']).map((a) => ({
                value: a,
                label: a,
              })),
            ]}
          />

          <Select
            label="Subcategory"
            value={subCategory}
            onChange={(e) => updateParam({ subCategory: e.target.value })}
            options={[
              { value: 'All', label: 'All subcategories' },
              ...(facets?.subCategories ?? []).map((sc) => ({ value: sc, label: sc })),
            ]}
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Select
            label="Fund house"
            value={fundHouse}
            onChange={(e) => updateParam({ fundHouse: e.target.value })}
            options={[
              { value: 'All', label: 'All fund houses' },
              ...(facets?.fundHouses ?? []).map((fh) => ({ value: fh, label: fh })),
            ]}
          />
          <Select
            label="Plan"
            value={plan}
            onChange={(e) => updateParam({ plan: e.target.value })}
            options={[
              { value: 'Direct', label: 'Direct Plan' },
              { value: 'Regular', label: 'Regular Plan' },
              { value: 'All', label: 'All plans' },
            ]}
          />
          <Select
            label="Option"
            value={option}
            onChange={(e) => updateParam({ option: e.target.value })}
            options={[
              { value: 'Growth', label: 'Growth' },
              { value: 'IDCW', label: 'IDCW' },
              { value: 'All', label: 'All options' },
            ]}
          />
          <Select
            label="Min track record"
            value={String(minYears)}
            onChange={(e) => updateParam({ minYears: e.target.value === '0' ? null : e.target.value })}
            options={[
              { value: '0', label: 'Any history' },
              { value: '3', label: '3+ years' },
              { value: '5', label: '5+ years' },
              { value: '10', label: '10+ years' },
            ]}
          />
          <Input
            label="Min 3Y CAGR (%)"
            type="number"
            placeholder="e.g. 12"
            value={min3YCagr}
            onChange={(e) => updateParam({ min3Y: e.target.value || null }, false)}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-warm pt-3 text-xs text-muted">
          <span>
            {data
              ? `${data.total.toLocaleString('en-IN')} schemes match directory filters · As of ${formatDisplayDate(data.latestDate)}`
              : 'Loading AMFI directory...'}
            {metricsQuery.isFetching ? ' · Computing live returns & risk...' : ''}
          </span>
          <Button variant="ghost" size="sm" onClick={resetAll}>
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset filters</span>
          </Button>
        </div>
      </div>

      {isLoading ? (
        <TableSkeleton rows={8} />
      ) : isError ? (
        <ErrorState
          message={error instanceof Error ? error.message : 'Unable to load screener directory.'}
          onRetry={() => {
            void refetch();
          }}
        />
      ) : enrichedRows.length === 0 ? (
        <EmptyState
          title="No schemes match your screen criteria"
          description="Try clearing the minimum 3Y CAGR threshold, track record filter, or widening your category."
          action={
            <Button variant="secondary" size="sm" onClick={resetAll}>
              Reset filters
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          <div className="overflow-x-auto rounded-xl border border-border-warm bg-surface">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="border-b border-border-warm bg-cream-subtle text-xs font-semibold text-muted-strong">
                <tr>
                  <th className="px-4 py-3">
                    <button type="button" onClick={() => toggleSort('schemeName')} className="hover:text-forest">
                      Scheme {sortKey === 'schemeName' ? (sortDir === 'desc' ? '↓' : '↑') : ''}
                    </button>
                  </th>
                  <th className="px-3 py-3 text-right whitespace-nowrap">Latest NAV</th>
                  <th className="px-3 py-3 text-right whitespace-nowrap">
                    <button type="button" onClick={() => toggleSort('trackRecordYears')} className="hover:text-forest">
                      History {sortKey === 'trackRecordYears' ? (sortDir === 'desc' ? '↓' : '↑') : ''}
                    </button>
                  </th>
                  <th className="px-3 py-3 text-right whitespace-nowrap">
                    <button type="button" onClick={() => toggleSort('return1YPct')} className="hover:text-forest">
                      1Y {sortKey === 'return1YPct' ? (sortDir === 'desc' ? '↓' : '↑') : ''}
                    </button>
                  </th>
                  <th className="px-3 py-3 text-right whitespace-nowrap">
                    <button type="button" onClick={() => toggleSort('cagr3YPct')} className="hover:text-forest">
                      3Y CAGR {sortKey === 'cagr3YPct' ? (sortDir === 'desc' ? '↓' : '↑') : ''}
                    </button>
                  </th>
                  <th className="px-3 py-3 text-right whitespace-nowrap">
                    <button type="button" onClick={() => toggleSort('cagr5YPct')} className="hover:text-forest">
                      5Y CAGR {sortKey === 'cagr5YPct' ? (sortDir === 'desc' ? '↓' : '↑') : ''}
                    </button>
                  </th>
                  <th className="px-3 py-3 text-right whitespace-nowrap">
                    <button type="button" onClick={() => toggleSort('volatilityPct')} className="hover:text-forest">
                      Volatility {sortKey === 'volatilityPct' ? (sortDir === 'desc' ? '↓' : '↑') : ''}
                    </button>
                  </th>
                  <th className="px-3 py-3 text-right whitespace-nowrap">
                    <button type="button" onClick={() => toggleSort('maxDrawdownPct')} className="hover:text-forest">
                      Max DD {sortKey === 'maxDrawdownPct' ? (sortDir === 'desc' ? '↓' : '↑') : ''}
                    </button>
                  </th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">
                    <button type="button" onClick={() => toggleSort('consistency3YPosPct')} className="hover:text-forest">
                      3Y Pos. {sortKey === 'consistency3YPosPct' ? (sortDir === 'desc' ? '↓' : '↑') : ''}
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-warm">
                {enrichedRows.map(({ scheme, metric }) => (
                  <tr key={scheme.schemeCode} className="hover:bg-cream-subtle/60">
                    <td className="px-4 py-3 max-w-[280px]">
                      <Link
                        to={`/mutual-funds/${scheme.schemeCode}`}
                        className="font-medium text-forest hover:underline leading-snug block"
                      >
                        {scheme.fullName}
                      </Link>
                      <p className="mt-0.5 text-[11px] text-muted truncate">
                        {scheme.fundHouse} · {scheme.subCategory}
                      </p>
                    </td>
                    <td className="px-3 py-3 text-right text-xs font-medium text-ink tabular-nums whitespace-nowrap">
                      {scheme.latestNav !== null ? formatNav(scheme.latestNav) : 'N.A.'}
                    </td>
                    <td className="px-3 py-3 text-right text-xs text-muted-strong tabular-nums whitespace-nowrap">
                      {metricsQuery.isLoading && !metric
                        ? '…'
                        : metric?.trackRecordYears !== null && metric?.trackRecordYears !== undefined
                          ? `${metric.trackRecordYears.toFixed(1)}y`
                          : '—'}
                    </td>
                    <td
                      className={cn(
                        'px-3 py-3 text-right text-xs font-medium tabular-nums whitespace-nowrap',
                        metric?.return1YPct === null || metric?.return1YPct === undefined
                          ? 'text-muted'
                          : metric.return1YPct >= 0
                            ? 'text-forest'
                            : 'text-[#9e3f3b]'
                      )}
                    >
                      {metric?.return1YPct !== null && metric?.return1YPct !== undefined
                        ? formatPercent(metric.return1YPct, { signed: true })
                        : '—'}
                    </td>
                    <td
                      className={cn(
                        'px-3 py-3 text-right text-xs font-semibold tabular-nums whitespace-nowrap',
                        metric?.cagr3YPct === null || metric?.cagr3YPct === undefined
                          ? 'text-muted font-normal'
                          : metric.cagr3YPct >= 0
                            ? 'text-forest'
                            : 'text-[#9e3f3b]'
                      )}
                    >
                      {metric?.cagr3YPct !== null && metric?.cagr3YPct !== undefined
                        ? formatPercent(metric.cagr3YPct, { signed: true })
                        : '—'}
                    </td>
                    <td
                      className={cn(
                        'px-3 py-3 text-right text-xs font-semibold tabular-nums whitespace-nowrap',
                        metric?.cagr5YPct === null || metric?.cagr5YPct === undefined
                          ? 'text-muted font-normal'
                          : metric.cagr5YPct >= 0
                            ? 'text-forest'
                            : 'text-[#9e3f3b]'
                      )}
                    >
                      {metric?.cagr5YPct !== null && metric?.cagr5YPct !== undefined
                        ? formatPercent(metric.cagr5YPct, { signed: true })
                        : '—'}
                    </td>
                    <td className="px-3 py-3 text-right text-xs text-muted-strong tabular-nums whitespace-nowrap">
                      {metric?.volatilityPct !== null && metric?.volatilityPct !== undefined
                        ? formatPercent(metric.volatilityPct)
                        : '—'}
                    </td>
                    <td
                      className={cn(
                        'px-3 py-3 text-right text-xs tabular-nums whitespace-nowrap',
                        metric?.maxDrawdownPct !== null && metric?.maxDrawdownPct !== undefined
                          ? 'text-[#9e3f3b]'
                          : 'text-muted'
                      )}
                    >
                      {metric?.maxDrawdownPct !== null && metric?.maxDrawdownPct !== undefined
                        ? formatPercent(metric.maxDrawdownPct)
                        : '—'}
                    </td>
                    <td className="px-4 py-3 text-right text-xs font-medium text-ink tabular-nums whitespace-nowrap">
                      {metric?.consistency3YPosPct !== null && metric?.consistency3YPosPct !== undefined
                        ? formatPercent(metric.consistency3YPosPct, { decimals: 0 })
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <Pagination
            page={data?.page ?? page}
            pageSize={PAGE_SIZE}
            totalItems={data?.total ?? 0}
            onPageChange={(p) => updateParam({ page: String(p) }, false)}
          />
        </div>
      )}
    </ResearchToolShell>
  );
}
