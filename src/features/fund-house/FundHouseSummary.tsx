import { Link } from 'react-router-dom';
import { formatDisplayDate } from '@/utils/date';
import type { FundHousePlanFilter, FundHouseSummaryStats } from '@/types/fundHouse';

interface AmcLiveHeroStats {
  avg3YCagr: number | null;
  avg5YCagr: number | null;
  count3Y: number;
  count5Y: number;
  top3YFund: {
    schemeCode: string;
    schemeName: string;
    cagr3YPct: number;
    subCategory: string;
  } | null;
  longestFund: {
    schemeCode: string;
    schemeName: string;
    years: number;
  } | null;
  avgConsistency3YPosPct: number | null;
  evaluatedCount: number;
}

interface FundHouseSummaryProps {
  amcName: string;
  summary: FundHouseSummaryStats;
  liveStats: AmcLiveHeroStats;
  planType: FundHousePlanFilter;
  loadingReturns: boolean;
}

function formatSignedPct(val: number | null | undefined, digits = 2): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return '—';
  const abs = Math.abs(val).toFixed(digits);
  if (val > 0) return `+${abs}%`;
  if (val < 0) return `−${abs}%`;
  return `0.${'0'.repeat(digits)}%`;
}

export function FundHouseSummary({
  amcName,
  summary,
  liveStats,
  planType,
  loadingReturns,
}: FundHouseSummaryProps) {
  const breakdownParts: string[] = [];
  if (summary.categoryCounts.Equity > 0) breakdownParts.push(`${summary.categoryCounts.Equity} equity`);
  if (summary.categoryCounts.Hybrid > 0) breakdownParts.push(`${summary.categoryCounts.Hybrid} hybrid`);
  if (summary.categoryCounts.Debt > 0) breakdownParts.push(`${summary.categoryCounts.Debt} debt`);
  if (summary.categoryCounts['Index & ETF'] > 0) breakdownParts.push(`${summary.categoryCounts['Index & ETF']} index & ETF`);
  if (summary.categoryCounts['Gold & Silver'] > 0) breakdownParts.push(`${summary.categoryCounts['Gold & Silver']} gold & silver`);
  if (summary.categoryCounts['Solution-oriented'] > 0) breakdownParts.push(`${summary.categoryCounts['Solution-oriented']} solution`);
  if (summary.categoryCounts.SIF > 0) breakdownParts.push(`${summary.categoryCounts.SIF} SIF`);

  const rankLabel =
    summary.lineupRank === 1
      ? '1st largest'
      : summary.lineupRank === 2
        ? '2nd largest'
        : summary.lineupRank === 3
          ? '3rd largest'
          : `${summary.lineupRank}th largest`;

  return (
    <section aria-label={`${amcName} overview summary`} className="space-y-2.5">
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        {/* Card 1: Deep Forest Hero Card (replaces reference dark navy card) */}
        <article className="rounded-2xl bg-forest p-5 text-white shadow-sm">
          <p className="text-xs font-medium text-white/75">
            Avg. 3Y CAGR ({planType})
          </p>
          <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums text-white sm:text-[26px]">
            {loadingReturns && liveStats.avg3YCagr === null
              ? 'Loading…'
              : formatSignedPct(liveStats.avg3YCagr)}
          </p>
          <p className="mt-2 text-xs text-white/75">
            {liveStats.count3Y > 0
              ? (
                <>
                  {liveStats.count3Y} funds ·{' '}
                  <span className="whitespace-nowrap">
                    {summary.latestNavDate ? formatDisplayDate(summary.latestNavDate) : 'latest NAV'}
                  </span>
                </>
              )
              : `${rankLabel} of ${summary.totalAmcs} AMCs`}
          </p>
        </article>

        {/* Card 2: Funds on ShriNivesh */}
        <article className="rounded-2xl border border-border-warm bg-surface p-5">
          <p className="text-xs font-medium text-muted">
            Funds on ShriNivesh
          </p>
          <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums text-ink sm:text-[26px]">
            {summary.totalFunds}
          </p>
          <p className="mt-2 text-xs leading-relaxed text-muted-strong">
            {breakdownParts.join(' · ') || `${summary.totalVariants} plan rows`}
          </p>
        </article>

        {/* Card 3: Top 3Y Performer (real MFapi calculated) */}
        <article className="rounded-2xl border border-border-warm bg-surface p-5">
          <p className="text-xs font-medium text-muted">
            Top 3Y performer ({planType})
          </p>
          {liveStats.top3YFund ? (
            <>
              <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums text-ink sm:text-[26px]">
                {formatSignedPct(liveStats.top3YFund.cagr3YPct)}
              </p>
              <Link
                to={`/mutual-funds/${liveStats.top3YFund.schemeCode}`}
                className="mt-2 line-clamp-2 text-xs font-medium leading-snug text-forest hover:underline"
                title={liveStats.top3YFund.schemeName}
              >
                {liveStats.top3YFund.schemeName}
              </Link>
            </>
          ) : (
            <>
              <p className="mt-2 text-2xl font-bold tracking-tight text-ink sm:text-[26px]">
                {loadingReturns ? 'Loading…' : '—'}
              </p>
              <p className="mt-2 text-xs text-muted-strong">
                Needs 3+ years of NAV history
              </p>
            </>
          )}
        </article>

        {/* Card 4: Biggest Category */}
        <article className="rounded-2xl border border-border-warm bg-surface p-5">
          <p className="text-xs font-medium text-muted">
            Biggest category
          </p>
          {summary.biggestCategoryByFunds ? (
            <>
              <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums text-ink sm:text-[26px]">
                {Math.round(summary.biggestCategoryByFunds.sharePct)}%
              </p>
              <p className="mt-2 text-xs text-muted-strong">
                of its funds are in <span className="font-medium text-ink">{summary.biggestCategoryByFunds.category}</span>
              </p>
            </>
          ) : (
            <>
              <p className="mt-2 text-2xl font-bold text-ink">—</p>
              <p className="mt-2 text-xs text-muted-strong">No category data</p>
            </>
          )}
        </article>
      </div>

      {/* Reference-style coverage note directly below the 4 cards */}
      <p className="text-xs text-muted">
        {rankLabel} open-ended line-up of {summary.totalAmcs} AMCs ({summary.fundSharePct.toFixed(1)}% of tracked funds).
        {liveStats.evaluatedCount > 0 && (
          <> Live MFapi NAV returns evaluated for {liveStats.evaluatedCount} of {summary.totalFunds} funds (new funds may lack 3Y/5Y history).</>
        )}
        {liveStats.avgConsistency3YPosPct !== null && (
          <> Average 3Y rolling positive windows: {liveStats.avgConsistency3YPosPct.toFixed(0)}%.</>
        )}
        {' '}Scheme AUM is not published in AMFI NAVAll.txt.
      </p>
    </section>
  );
}
