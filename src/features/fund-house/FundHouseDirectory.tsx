import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { LiveSearchDropdown } from '@/components/ui/LiveSearchDropdown';
import { cn } from '@/utils/cn';
import type { FundHouseDirectoryResponse, FundHouseDirectoryRow } from '@/types/fundHouse';

type SortKey =
  | 'name'
  | 'fundCount'
  | 'fundSharePct'
  | 'Equity'
  | 'Hybrid'
  | 'Debt'
  | 'Index & ETF';

interface FundHouseDirectoryProps {
  data: FundHouseDirectoryResponse;
  onSelectAmc: (slug: string) => void;
  includeClosedEnded: boolean;
  onToggleClosedEnded: (next: boolean) => void;
}

export function FundHouseDirectory({
  data,
  onSelectAmc,
  includeClosedEnded,
  onToggleClosedEnded,
}: FundHouseDirectoryProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('fundCount');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const showGoldSilver = useMemo(
    () => data.items.some((i) => i.categoryCounts['Gold & Silver'] > 0),
    [data.items]
  );
  const showSolution = useMemo(
    () => data.items.some((i) => i.categoryCounts['Solution-oriented'] > 0),
    [data.items]
  );
  const showSif = useMemo(
    () => data.items.some((i) => i.categoryCounts.SIF > 0),
    [data.items]
  );

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'name' ? 'asc' : 'desc');
    }
  };

  const rows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = q
      ? data.items.filter(
          (item) =>
            item.name.toLowerCase().includes(q) ||
            item.shortName.toLowerCase().includes(q)
        )
      : data.items;

    const getVal = (row: FundHouseDirectoryRow): string | number => {
      switch (sortKey) {
        case 'name':
          return row.shortName.toLowerCase();
        case 'fundCount':
          return row.fundCount;
        case 'fundSharePct':
          return row.fundSharePct;
        default:
          return row.categoryCounts[sortKey];
      }
    };

    return [...filtered].sort((a, b) => {
      const va = getVal(a);
      const vb = getVal(b);
      if (typeof va === 'string' && typeof vb === 'string') {
        return sortDir === 'asc' ? va.localeCompare(vb) : vb.localeCompare(va);
      }
      const diff = Number(va) - Number(vb);
      return sortDir === 'asc' ? diff : -diff;
    });
  }, [data.items, searchQuery, sortKey, sortDir]);

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) {
      return <ArrowUpDown className="h-3 w-3 text-muted/60" aria-hidden="true" />;
    }
    return sortDir === 'asc' ? (
      <ArrowUp className="h-3 w-3 text-forest" aria-hidden="true" />
    ) : (
      <ArrowDown className="h-3 w-3 text-forest" aria-hidden="true" />
    );
  };

  return (
    <section className="space-y-3.5" aria-labelledby="all-fund-houses-heading">
      {/* Header Row matching reference screenshot */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2
            id="all-fund-houses-heading"
            className="text-xl font-bold tracking-tight text-ink"
          >
            All {data.summary.totalAmcs} fund houses
          </h2>
          <p className="mt-0.5 text-sm text-muted-strong">
            {data.summary.totalFunds.toLocaleString('en-IN')}{' '}
            {includeClosedEnded ? 'listed' : 'open-ended'} funds across AMFI NAVAll.txt. Tap a column heading to sort.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <LiveSearchDropdown<FundHouseDirectoryRow>
            className="w-full sm:w-72"
            ariaLabel="Find a fund house"
            placeholder="Find a fund house"
            value={searchQuery}
            onChange={setSearchQuery}
            items={rows.slice(0, 8)}
            emptyMessage={`No fund houses match “${searchQuery.trim()}”.`}
            getItemKey={(amc) => amc.slug}
            onSelect={(amc) => {
              setSearchQuery('');
              onSelectAmc(amc.slug);
            }}
            header={
              searchQuery.trim()
                ? `${rows.length} matching fund house${rows.length === 1 ? '' : 's'}`
                : 'Top fund houses by scheme count'
            }
            renderItem={(amc) => (
              <>
                <div className="min-w-0">
                  <span className="block truncate text-sm font-medium text-ink">
                    {amc.shortName}
                  </span>
                  <span className="mt-0.5 block truncate text-[11px] text-muted">
                    {amc.name} · {amc.fundSharePct.toFixed(1)}% share
                  </span>
                </div>
                <span className="shrink-0 text-xs font-semibold text-forest tabular-nums">
                  {amc.fundCount} funds
                </span>
              </>
            )}
          />
        </div>
      </div>

      {/* Clean White Directory Table */}
      <div className="overflow-hidden rounded-2xl border border-border-warm bg-surface">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border-warm bg-cream-subtle/50 text-xs font-medium text-muted">
                <th className="py-3.5 pl-5 pr-3 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('name')}
                    className={cn(
                      'inline-flex items-center gap-1 hover:text-ink',
                      sortKey === 'name' && 'font-semibold text-ink'
                    )}
                  >
                    Fund house {renderSortIcon('name')}
                  </button>
                </th>
                <th className="px-3 py-3.5 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('fundCount')}
                    className={cn(
                      'inline-flex items-center justify-end gap-1 hover:text-ink',
                      sortKey === 'fundCount' && 'font-semibold text-forest'
                    )}
                  >
                    Funds {renderSortIcon('fundCount')}
                  </button>
                </th>
                <th className="px-3 py-3.5 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('fundSharePct')}
                    className={cn(
                      'inline-flex items-center justify-end gap-1 hover:text-ink',
                      sortKey === 'fundSharePct' && 'font-semibold text-forest'
                    )}
                  >
                    Share {renderSortIcon('fundSharePct')}
                  </button>
                </th>
                <th className="px-3 py-3.5 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('Equity')}
                    className={cn(
                      'inline-flex items-center justify-end gap-1 hover:text-ink',
                      sortKey === 'Equity' && 'font-semibold text-forest'
                    )}
                  >
                    Equity {renderSortIcon('Equity')}
                  </button>
                </th>
                <th className="px-3 py-3.5 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('Hybrid')}
                    className={cn(
                      'inline-flex items-center justify-end gap-1 hover:text-ink',
                      sortKey === 'Hybrid' && 'font-semibold text-forest'
                    )}
                  >
                    Hybrid {renderSortIcon('Hybrid')}
                  </button>
                </th>
                <th className="px-3 py-3.5 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('Debt')}
                    className={cn(
                      'inline-flex items-center justify-end gap-1 hover:text-ink',
                      sortKey === 'Debt' && 'font-semibold text-forest'
                    )}
                  >
                    Debt {renderSortIcon('Debt')}
                  </button>
                </th>
                <th className={cn('px-3 py-3.5 text-right whitespace-nowrap', !showGoldSilver && !showSolution && !showSif && 'pr-5')}>
                  <button
                    type="button"
                    onClick={() => toggleSort('Index & ETF')}
                    className={cn(
                      'inline-flex items-center justify-end gap-1 hover:text-ink',
                      sortKey === 'Index & ETF' && 'font-semibold text-forest'
                    )}
                  >
                    Index &amp; ETF {renderSortIcon('Index & ETF')}
                  </button>
                </th>
                {showGoldSilver && (
                  <th className={cn('px-3 py-3.5 text-right whitespace-nowrap', !showSolution && !showSif && 'pr-5')}>
                    Gold &amp; silver
                  </th>
                )}
                {showSolution && (
                  <th className={cn('px-3 py-3.5 text-right whitespace-nowrap', !showSif && 'pr-5')}>
                    Solution
                  </th>
                )}
                {showSif && (
                  <th className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">SIF</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-border-warm/80">
              {rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={7 + (showGoldSilver ? 1 : 0) + (showSolution ? 1 : 0) + (showSif ? 1 : 0)}
                    className="px-5 py-10 text-center text-sm text-muted"
                  >
                    No fund houses match &ldquo;{searchQuery}&rdquo;.
                  </td>
                </tr>
              ) : (
                rows.map((amc) => (
                  <tr
                    key={amc.slug}
                    className="transition-colors hover:bg-cream-subtle/70"
                  >
                    <td className="py-3.5 pl-5 pr-3 font-semibold text-ink whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onSelectAmc(amc.slug)}
                        className="text-left hover:text-forest hover:underline focus:outline-none focus-visible:underline"
                      >
                        {amc.shortName}
                      </button>
                    </td>
                    <td className="px-3 py-3.5 text-right font-bold tabular-nums text-ink whitespace-nowrap">
                      {amc.fundCount}
                    </td>
                    <td className="px-3 py-3.5 text-right tabular-nums text-muted-strong whitespace-nowrap">
                      {amc.fundSharePct.toFixed(1)}%
                    </td>
                    <td className="px-3 py-3.5 text-right tabular-nums text-muted-strong whitespace-nowrap">
                      {amc.categoryCounts.Equity || '—'}
                    </td>
                    <td className="px-3 py-3.5 text-right tabular-nums text-muted-strong whitespace-nowrap">
                      {amc.categoryCounts.Hybrid || '—'}
                    </td>
                    <td className="px-3 py-3.5 text-right tabular-nums text-muted-strong whitespace-nowrap">
                      {amc.categoryCounts.Debt || '—'}
                    </td>
                    <td className={cn('px-3 py-3.5 text-right tabular-nums text-muted-strong whitespace-nowrap', !showGoldSilver && !showSolution && !showSif && 'pr-5')}>
                      {amc.categoryCounts['Index & ETF'] || '—'}
                    </td>
                    {showGoldSilver && (
                      <td className={cn('px-3 py-3.5 text-right tabular-nums text-muted-strong whitespace-nowrap', !showSolution && !showSif && 'pr-5')}>
                        {amc.categoryCounts['Gold & Silver'] || '—'}
                      </td>
                    )}
                    {showSolution && (
                      <td className={cn('px-3 py-3.5 text-right tabular-nums text-muted-strong whitespace-nowrap', !showSif && 'pr-5')}>
                        {amc.categoryCounts['Solution-oriented'] || '—'}
                      </td>
                    )}
                    {showSif && (
                      <td className="py-3.5 pl-3 pr-5 text-right tabular-nums text-muted-strong whitespace-nowrap">
                        {amc.categoryCounts.SIF || '—'}
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Reference-style table footnote + subtle closed-ended toggle */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <p className="text-xs leading-relaxed text-muted max-w-4xl">
          Counts unique mutual fund families (Direct and Regular, Growth and IDCW merged) from the official AMFI NAVAll.txt feed.{' '}
          {includeClosedEnded
            ? 'Showing all listed schemes including closed-ended funds and FMPs.'
            : `Leaves out ${data.summary.closedEndedExcluded.toLocaleString('en-IN')} closed-ended fund and FMP plan rows so figures reflect open-ended line-ups.`}
          {' '}Equity, Hybrid, and Debt count actively managed schemes; index funds and ETFs are counted apart. Scheme AUM is not published in AMFI NAVAll.txt or MFapi, so Share shows share of the open-ended fund line-up.
        </p>
        <label className="inline-flex shrink-0 cursor-pointer items-center gap-2 text-xs font-medium text-muted-strong hover:text-ink">
          <input
            type="checkbox"
            checked={includeClosedEnded}
            onChange={(e) => onToggleClosedEnded(e.target.checked)}
            className="h-3.5 w-3.5 rounded border-border-warm accent-forest"
          />
          Include FMPs &amp; closed-ended
        </label>
      </div>
    </section>
  );
}
