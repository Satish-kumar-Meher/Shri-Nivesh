import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowDown, ArrowUp, ArrowUpDown, Scale, X } from 'lucide-react';
import { Button, LiveSearchDropdown } from '@/components/ui';
import { getPlanSchemeCode, getQuartileMeta } from '@/utils/fundHouseMath';
import { cn } from '@/utils/cn';
import type { SchemeMetricsSummary } from '@/types';
import {
  FUND_HOUSE_CATEGORY_ORDER,
  type FundHouseCategoryKey,
  type FundHousePlanFilter,
  type FundHouseSchemePeerRank,
  type FundHouseSchemeRow,
} from '@/types/fundHouse';

type TableSortKey =
  | 'schemeName'
  | 'return1Y'
  | 'cagr3Y'
  | 'cagr5Y'
  | 'volatility'
  | 'vsMedian3Y'
  | 'quartile3Y';

const INITIAL_VISIBLE_ROWS = 20;
const MAX_COMPARE = 4;

interface FundHouseSchemeTableProps {
  schemes: FundHouseSchemeRow[];
  planType: FundHousePlanFilter;
  metricsByCode: Record<string, SchemeMetricsSummary>;
  loadingCodes: Set<string>;
  peerBySchemeCode: Record<string, FundHouseSchemePeerRank>;
  onRequestCodes: (codes: string[]) => void;
}

function formatReturnCell(
  value: number | null | undefined,
  loading: boolean
): { text: string; className: string } {
  if (loading) return { text: '…', className: 'text-muted' };
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return { text: '—', className: 'text-muted' };
  }
  const abs = Math.abs(value).toFixed(2);
  if (value > 0) return { text: `+${abs}%`, className: 'text-emerald-700 font-medium' };
  if (value < 0) return { text: `−${abs}%`, className: 'text-red-700 font-medium' };
  return { text: '0.00%', className: 'text-ink' };
}

function formatPtsCell(
  value: number | null | undefined
): { text: string; className: string } {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return { text: '—', className: 'text-muted' };
  }
  const abs = Math.abs(value).toFixed(2);
  if (value > 0) return { text: `+${abs}`, className: 'text-emerald-700 font-medium' };
  if (value < 0) return { text: `−${abs}`, className: 'text-red-700 font-medium' };
  return { text: '0.00', className: 'text-ink' };
}

export function FundHouseSchemeTable({
  schemes,
  planType,
  metricsByCode,
  loadingCodes,
  peerBySchemeCode,
  onRequestCodes,
}: FundHouseSchemeTableProps) {
  const navigate = useNavigate();
  const defaultCat: 'All' | FundHouseCategoryKey = useMemo(
    () => (schemes.some((s) => s.category === 'Equity') ? 'Equity' : 'All'),
    [schemes]
  );

  const [activeCategory, setActiveCategory] = useState<'All' | FundHouseCategoryKey>(defaultCat);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortKey, setSortKey] = useState<TableSortKey>('cagr3Y');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [showAll, setShowAll] = useState(false);
  const [selectedFamilyIds, setSelectedFamilyIds] = useState<string[]>([]);

  useEffect(() => {
    setActiveCategory(defaultCat);
    setSearchQuery('');
    setShowAll(false);
    setSelectedFamilyIds([]);
  }, [schemes, defaultCat]);

  const categoryCounts = useMemo(() => {
    const counts = new Map<FundHouseCategoryKey, number>();
    for (const s of schemes) {
      counts.set(s.category, (counts.get(s.category) ?? 0) + 1);
    }
    return counts;
  }, [schemes]);

  const availableCategories = useMemo(
    () => FUND_HOUSE_CATEGORY_ORDER.filter((cat) => (categoryCounts.get(cat) ?? 0) > 0),
    [categoryCounts]
  );

  const filteredSchemes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return schemes.filter((s) => {
      if (activeCategory !== 'All' && s.category !== activeCategory) return false;
      if (q && !`${s.schemeName} ${s.subCategory} ${s.category}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [schemes, activeCategory, searchQuery]);

  const sortedSchemes = useMemo(() => {
    const list = [...filteredSchemes];
    list.sort((a, b) => {
      const codeA = getPlanSchemeCode(a, planType);
      const codeB = getPlanSchemeCode(b, planType);
      const mA = codeA ? metricsByCode[codeA] : undefined;
      const mB = codeB ? metricsByCode[codeB] : undefined;
      const pA = codeA ? peerBySchemeCode[codeA] : undefined;
      const pB = codeB ? peerBySchemeCode[codeB] : undefined;

      let va: string | number | null = null;
      let vb: string | number | null = null;

      switch (sortKey) {
        case 'schemeName':
          va = a.schemeName.toLowerCase();
          vb = b.schemeName.toLowerCase();
          break;
        case 'return1Y':
          va = mA?.return1YPct ?? null;
          vb = mB?.return1YPct ?? null;
          break;
        case 'cagr3Y':
          va = mA?.cagr3YPct ?? null;
          vb = mB?.cagr3YPct ?? null;
          break;
        case 'cagr5Y':
          va = mA?.cagr5YPct ?? null;
          vb = mB?.cagr5YPct ?? null;
          break;
        case 'volatility':
          va = mA?.volatilityPct ?? null;
          vb = mB?.volatilityPct ?? null;
          break;
        case 'vsMedian3Y':
          va = pA?.vsMedian3YPts ?? null;
          vb = pB?.vsMedian3YPts ?? null;
          break;
        case 'quartile3Y':
          va = pA?.quartile3Y ?? null;
          vb = pB?.quartile3Y ?? null;
          break;
      }

      if (va === null && vb === null) return a.schemeName.localeCompare(b.schemeName);
      if (va === null) return 1;
      if (vb === null) return -1;
      if (typeof va === 'string' && typeof vb === 'string') {
        return sortDir === 'asc' ? va.localeCompare(vb) : vb.localeCompare(va);
      }
      const diff = Number(va) - Number(vb);
      return sortDir === 'asc' ? diff : -diff;
    });
    return list;
  }, [filteredSchemes, sortKey, sortDir, planType, metricsByCode, peerBySchemeCode]);

  const visibleSchemes = useMemo(
    () => (showAll ? sortedSchemes : sortedSchemes.slice(0, INITIAL_VISIBLE_ROWS)),
    [showAll, sortedSchemes]
  );

  // Ask parent to fetch metrics for visible rows using stable string key
  const visibleCodesKey = useMemo(
    () =>
      Array.from(
        new Set(
          visibleSchemes
            .map((r) => getPlanSchemeCode(r, planType))
            .filter((c): c is string => Boolean(c))
        )
      ).join(','),
    [visibleSchemes, planType]
  );

  useEffect(() => {
    if (!visibleCodesKey) return;
    onRequestCodes(visibleCodesKey.split(','));
  }, [visibleCodesKey, onRequestCodes]);

  const toggleSort = (key: TableSortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'schemeName' || key === 'quartile3Y' || key === 'volatility' ? 'asc' : 'desc');
    }
  };

  const renderSortIcon = (key: TableSortKey) => {
    if (sortKey !== key) {
      return <ArrowUpDown className="h-3 w-3 text-muted/60" aria-hidden="true" />;
    }
    return sortDir === 'asc' ? (
      <ArrowUp className="h-3 w-3 text-forest" aria-hidden="true" />
    ) : (
      <ArrowDown className="h-3 w-3 text-forest" aria-hidden="true" />
    );
  };

  const toggleCompare = (familyId: string) => {
    setSelectedFamilyIds((prev) => {
      if (prev.includes(familyId)) return prev.filter((id) => id !== familyId);
      if (prev.length >= MAX_COMPARE) return prev;
      return [...prev, familyId];
    });
  };

  const handleCompareSelected = () => {
    const codes = selectedFamilyIds
      .map((id) => schemes.find((s) => s.familyId === id))
      .filter((s): s is FundHouseSchemeRow => Boolean(s))
      .map((s) => getPlanSchemeCode(s, planType) ?? s.primarySchemeCode)
      .filter((c) => /^\d{4,8}$/.test(c));
    if (codes.length >= 2) {
      navigate(`/research/compare?funds=${codes.join(',')}`);
    }
  };

  return (
    <section aria-labelledby="all-amc-funds-heading" className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <h2
          id="all-amc-funds-heading"
          className="text-xl font-bold tracking-tight text-ink"
        >
          All {schemes.length} funds
        </h2>

        <LiveSearchDropdown<FundHouseSchemeRow>
          className="w-full sm:w-72"
          ariaLabel="Search schemes in this fund house"
          placeholder="Search fund names…"
          value={searchQuery}
          onChange={(val) => {
            setSearchQuery(val);
            setShowAll(false);
          }}
          items={filteredSchemes.slice(0, 8)}
          emptyMessage={`No schemes match “${searchQuery.trim()}”.`}
          getItemKey={(row) => row.familyId}
          onSelect={(row) => {
            const code = getPlanSchemeCode(row, planType) ?? row.primarySchemeCode;
            navigate(`/mutual-funds/${code}`);
          }}
          header={
            searchQuery.trim()
              ? `${filteredSchemes.length} matching scheme${filteredSchemes.length === 1 ? '' : 's'}`
              : `Schemes in ${activeCategory === 'All' ? 'this AMC' : activeCategory}`
          }
          renderItem={(row) => {
            const code = getPlanSchemeCode(row, planType) ?? row.primarySchemeCode;
            const cagr3 = code ? metricsByCode[code]?.cagr3YPct : null;
            return (
              <>
                <div className="min-w-0">
                  <span className="block truncate text-sm font-medium text-ink">
                    {row.schemeName}
                  </span>
                  <span className="mt-0.5 block truncate text-[11px] text-muted">
                    {row.category} · {row.subCategory} · #{code}
                  </span>
                </div>
                <span className="shrink-0 text-xs font-semibold text-forest tabular-nums">
                  {cagr3 != null && Number.isFinite(cagr3)
                    ? `${cagr3 > 0 ? '+' : ''}${cagr3.toFixed(1)}% 3Y`
                    : 'View'}
                </span>
              </>
            );
          }}
        />
      </div>

      {/* Rounded-full category filter pills matching reference screenshot */}
      <div
        role="tablist"
        aria-label="Filter funds by category"
        className="flex flex-wrap items-center gap-2"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeCategory === 'All'}
          onClick={() => {
            setActiveCategory('All');
            setShowAll(false);
          }}
          className={cn(
            'rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors',
            activeCategory === 'All'
              ? 'border-forest bg-forest text-white'
              : 'border-border-warm bg-surface text-muted-strong hover:border-forest/40 hover:text-ink'
          )}
        >
          All ({schemes.length})
        </button>
        {availableCategories.map((cat) => {
          const count = categoryCounts.get(cat) ?? 0;
          const active = activeCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setActiveCategory(cat);
                setShowAll(false);
              }}
              className={cn(
                'rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors',
                active
                  ? 'border-forest bg-forest text-white'
                  : 'border-border-warm bg-surface text-muted-strong hover:border-forest/40 hover:text-ink'
              )}
            >
              {cat} ({count})
            </button>
          );
        })}
      </div>

      {/* Compare selection bar */}
      {selectedFamilyIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-forest/30 bg-forest/5 px-4 py-2.5">
          <div className="flex items-center gap-2 text-sm text-ink">
            <Scale className="h-4 w-4 text-forest" aria-hidden="true" />
            <span>
              <span className="font-semibold">{selectedFamilyIds.length}</span> of {MAX_COMPARE} funds ticked to compare
              {selectedFamilyIds.length < 2 && (
                <span className="ml-1 text-xs text-muted">(tick at least 2)</span>
              )}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedFamilyIds([])}
              className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium text-muted-strong hover:text-ink"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Clear
            </button>
            <Button
              variant="primary"
              size="sm"
              disabled={selectedFamilyIds.length < 2}
              onClick={handleCompareSelected}
            >
              Compare Selected
            </Button>
          </div>
        </div>
      )}

      {/* Scheme Table matching reference screenshot */}
      <div className="overflow-hidden rounded-2xl border border-border-warm bg-surface">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border-warm bg-cream-subtle/60 text-xs text-muted">
                <th className="py-3.5 pl-5 pr-3">
                  <button
                    type="button"
                    onClick={() => toggleSort('schemeName')}
                    className="inline-flex items-center gap-1.5 font-semibold uppercase tracking-wider text-[11px] hover:text-ink"
                  >
                    Fund · Tick up to 4 to compare {renderSortIcon('schemeName')}
                  </button>
                </th>
                <th className="px-3 py-3.5 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('return1Y')}
                    className="inline-flex flex-col items-end hover:text-ink"
                  >
                    <span className="inline-flex items-center gap-1 font-semibold text-ink">
                      1Y {renderSortIcon('return1Y')}
                    </span>
                    <span className="text-[10px] font-normal text-muted">return</span>
                  </button>
                </th>
                <th className="px-3 py-3.5 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('cagr3Y')}
                    className="inline-flex flex-col items-end hover:text-ink"
                  >
                    <span className={cn('inline-flex items-center gap-1 font-semibold', sortKey === 'cagr3Y' ? 'text-forest' : 'text-ink')}>
                      3Y {renderSortIcon('cagr3Y')}
                    </span>
                    <span className="text-[10px] font-normal text-muted">CAGR</span>
                  </button>
                </th>
                <th className="px-3 py-3.5 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('cagr5Y')}
                    className="inline-flex flex-col items-end hover:text-ink"
                  >
                    <span className="inline-flex items-center gap-1 font-semibold text-ink">
                      5Y {renderSortIcon('cagr5Y')}
                    </span>
                    <span className="text-[10px] font-normal text-muted">CAGR</span>
                  </button>
                </th>
                <th className="px-3 py-3.5 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('volatility')}
                    className="inline-flex flex-col items-end hover:text-ink"
                  >
                    <span className="inline-flex items-center gap-1 font-semibold text-ink">
                      Risk {renderSortIcon('volatility')}
                    </span>
                    <span className="text-[10px] font-normal text-muted">ann. vol</span>
                  </button>
                </th>
                <th className="px-3 py-3.5 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('vsMedian3Y')}
                    className="inline-flex flex-col items-end hover:text-ink"
                  >
                    <span className="inline-flex items-center gap-1 font-semibold text-ink">
                      vs median {renderSortIcon('vsMedian3Y')}
                    </span>
                    <span className="text-[10px] font-normal text-muted">3Y, pts</span>
                  </button>
                </th>
                <th className="py-3.5 pl-3 pr-5 text-left whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('quartile3Y')}
                    className="inline-flex flex-col items-start hover:text-ink"
                  >
                    <span className="inline-flex items-center gap-1 font-semibold text-ink">
                      In category {renderSortIcon('quartile3Y')}
                    </span>
                    <span className="text-[10px] font-normal text-muted">3Y quarter</span>
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-warm/80">
              {visibleSchemes.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-sm text-muted">
                    No schemes match the current category and search filter.
                  </td>
                </tr>
              ) : (
                visibleSchemes.map((row) => {
                  const planCode = getPlanSchemeCode(row, planType);
                  const linkCode = planCode ?? row.primarySchemeCode;
                  const metrics = planCode ? metricsByCode[planCode] : undefined;
                  const peer = planCode ? peerBySchemeCode[planCode] : undefined;
                  const isLoadingRow = Boolean(planCode && loadingCodes.has(planCode));
                  const r1 = formatReturnCell(metrics?.return1YPct, isLoadingRow);
                  const r3 = formatReturnCell(metrics?.cagr3YPct, isLoadingRow);
                  const r5 = formatReturnCell(metrics?.cagr5YPct, isLoadingRow);
                  const vsMed = formatPtsCell(peer?.vsMedian3YPts);
                  const qMeta = getQuartileMeta(peer?.quartile3Y);
                  const isChecked = selectedFamilyIds.includes(row.familyId);
                  const disableCheckbox = !isChecked && selectedFamilyIds.length >= MAX_COMPARE;

                  return (
                    <tr
                      key={row.familyId}
                      className={cn(
                        'transition-colors hover:bg-cream-subtle/60',
                        isChecked && 'bg-forest/5'
                      )}
                    >
                      <td className="py-3.5 pl-5 pr-3">
                        <div className="flex items-start gap-3">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            disabled={disableCheckbox}
                            onChange={() => toggleCompare(row.familyId)}
                            aria-label={`Select ${row.schemeName} to compare`}
                            className="mt-1 h-4 w-4 shrink-0 cursor-pointer rounded-full border-border-warm accent-forest disabled:cursor-not-allowed disabled:opacity-35"
                          />
                          <div className="min-w-0">
                            <Link
                              to={`/mutual-funds/${linkCode}`}
                              className="font-semibold text-ink hover:text-forest hover:underline"
                            >
                              {row.schemeName}
                            </Link>
                            <p className="mt-0.5 text-xs text-muted">
                              {row.subCategory}
                              {metrics?.trackRecordYears != null && (
                                <span className="ml-1.5 text-muted/80">
                                  · {metrics.trackRecordYears.toFixed(1)}Y history
                                </span>
                              )}
                              {!planCode && (
                                <span className="ml-1.5 text-gold-ink">
                                  · {planType} plan unavailable
                                </span>
                              )}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className={cn('px-3 py-3.5 text-right tabular-nums whitespace-nowrap', r1.className)}>
                        {r1.text}
                      </td>
                      <td className={cn('px-3 py-3.5 text-right tabular-nums whitespace-nowrap', r3.className)}>
                        {r3.text}
                      </td>
                      <td className={cn('px-3 py-3.5 text-right tabular-nums whitespace-nowrap', r5.className)}>
                        {r5.text}
                      </td>
                      <td
                        className="px-3 py-3.5 text-right tabular-nums whitespace-nowrap text-muted-strong"
                        title={
                          metrics?.maxDrawdownPct != null
                            ? `Max historical drawdown: ${metrics.maxDrawdownPct.toFixed(1)}%`
                            : undefined
                        }
                      >
                        {isLoadingRow
                          ? '…'
                          : metrics?.volatilityPct != null
                            ? `${metrics.volatilityPct.toFixed(1)}%`
                            : '—'}
                      </td>
                      <td className={cn('px-3 py-3.5 text-right tabular-nums whitespace-nowrap', vsMed.className)}>
                        {vsMed.text}
                      </td>
                      <td className="py-3.5 pl-3 pr-5 whitespace-nowrap">
                        {peer?.quartile3Y ? (
                          <span className={cn('inline-flex items-center gap-1.5 text-xs', qMeta.textClass)}>
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full"
                              style={{ backgroundColor: qMeta.dotColor }}
                              aria-hidden="true"
                            />
                            {qMeta.label}
                          </span>
                        ) : (
                          <span className="text-xs text-muted">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Show all pill button + footnote matching screenshot */}
      <div className="space-y-2.5">
        {sortedSchemes.length > INITIAL_VISIBLE_ROWS && (
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setShowAll((prev) => !prev)}
              className="rounded-full border border-border-warm bg-surface px-4 py-2 text-xs font-semibold text-ink transition-colors hover:border-forest/50 hover:text-forest"
            >
              {showAll
                ? `Show top ${INITIAL_VISIBLE_ROWS} funds`
                : `Show all ${sortedSchemes.length} funds`}
            </button>
            <span className="text-xs text-muted">
              Showing {visibleSchemes.length} of {sortedSchemes.length} funds
            </span>
          </div>
        )}

        <p className="text-xs leading-relaxed text-muted">
          {planType} Growth plans (ETFs share a single plan). Returns over 1 year are annualized averages (CAGR) from MFapi NAV history. &ldquo;Risk&rdquo; shows annualized daily NAV volatility (hover for max historical drawdown). &ldquo;vs median&rdquo; is the fund&apos;s 3-year CAGR minus the live cross-AMC median of its AMFI sub-category; &ldquo;In category&rdquo; ranks active funds among active peers (minimum 4 peers required; index funds and ETFs are excluded from peer quartiles). Past performance may or may not be sustained in future; this is not a recommendation.
        </p>
      </div>
    </section>
  );
}
