import { Loader2 } from 'lucide-react';
import type { FundHousePeerPeriodSummary, FundHousePlanFilter } from '@/types/fundHouse';

interface FundHousePeerDistributionProps {
  planType: FundHousePlanFilter;
  periods: FundHousePeerPeriodSummary[] | null;
  loading: boolean;
  error: string | null;
  evaluatedPeers?: number;
  totalPeers?: number;
}

const QUARTILE_STYLES = [
  { label: 'Top quarter', color: '#193d35' },
  { label: '2nd quarter', color: '#4a7c6f' },
  { label: '3rd quarter', color: '#d99a55' },
  { label: 'Bottom quarter', color: '#b91c1c' },
] as const;

export function FundHousePeerDistribution({
  planType,
  periods,
  loading,
  error,
  evaluatedPeers,
}: FundHousePeerDistributionProps) {
  return (
    <section aria-labelledby="peer-distribution-heading" className="space-y-3.5">
      <div>
        <h2
          id="peer-distribution-heading"
          className="text-xl font-bold tracking-tight text-ink"
        >
          Track record against peers
        </h2>
        <p className="mt-1 text-sm text-muted-strong max-w-3xl">
          Each actively managed fund is placed among the active open-ended funds of its own AMFI category ({planType} plans): the top quarter has the highest MFapi CAGR. Index funds and ETFs are left out here.
        </p>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {['Over 3 years', 'Over 5 years'].map((heading) => (
            <div
              key={heading}
              className="rounded-2xl border border-border-warm bg-surface p-5 space-y-3"
            >
              <p className="text-sm font-bold text-ink">{heading}</p>
              <div className="flex items-center gap-2 text-sm text-muted">
                <Loader2 className="h-4 w-4 animate-spin text-forest" aria-hidden="true" />
                <span>Computing live cross-AMC category quartiles via MFapi…</span>
              </div>
              <div className="h-3 w-full animate-pulse rounded-full bg-cream-subtle" />
              <div className="grid grid-cols-2 gap-2 pt-1">
                {QUARTILE_STYLES.map((q) => (
                  <div key={q.label} className="h-4 w-28 animate-pulse rounded bg-cream-subtle" />
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-border-warm bg-surface p-5 text-sm text-muted-strong">
          {error}
        </div>
      ) : periods ? (
        <div className="space-y-2">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {periods.map((panel) => {
              const title = panel.period === '3Y' ? 'Over 3 years' : 'Over 5 years';
              return (
                <article
                  key={panel.period}
                  className="rounded-2xl border border-border-warm bg-surface p-5 space-y-3.5"
                >
                  <p className="text-sm font-semibold text-muted-strong">{title}</p>

                  {panel.available && panel.totalRanked > 0 ? (
                    <>
                      <p className="text-base text-muted-strong">
                        <span className="text-2xl font-bold tabular-nums text-ink">
                          {panel.topHalfCount} of {panel.totalRanked}
                        </span>{' '}
                        active funds in the top half of their category
                      </p>

                      {/* 4-Segment Horizontal Quartile Bar matching screenshot */}
                      <div
                        className="flex h-3 w-full overflow-hidden rounded-full bg-cream-subtle"
                        role="img"
                        aria-label={panel.quartileCounts
                          .map((count, idx) => `${QUARTILE_STYLES[idx].label}: ${count}`)
                          .join(', ')}
                      >
                        {panel.quartileCounts.map((count, idx) => {
                          if (count === 0) return null;
                          const pct = (count / panel.totalRanked) * 100;
                          return (
                            <div
                              key={QUARTILE_STYLES[idx].label}
                              style={{
                                width: `${pct}%`,
                                backgroundColor: QUARTILE_STYLES[idx].color,
                              }}
                              title={`${QUARTILE_STYLES[idx].label}: ${count} funds (${pct.toFixed(0)}%)`}
                              className="h-full transition-all duration-300"
                            />
                          );
                        })}
                      </div>

                      {/* 2x2 Quartile Legend */}
                      <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                        {panel.quartileCounts.map((count, idx) => (
                          <div key={QUARTILE_STYLES[idx].label} className="flex items-center gap-2">
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full"
                              style={{ backgroundColor: QUARTILE_STYLES[idx].color }}
                              aria-hidden="true"
                            />
                            <span className="text-muted-strong">
                              {QUARTILE_STYLES[idx].label}:{' '}
                              <span className="font-bold tabular-nums text-ink">{count}</span>
                            </span>
                          </div>
                        ))}
                      </div>

                      {/* Bottom Category Median Summary */}
                      <p className="border-t border-border-warm pt-3 text-xs text-muted-strong">
                        <span className="font-bold tabular-nums text-ink">
                          {panel.beatMedianCount} of {panel.totalComparedMedian}
                        </span>{' '}
                        active funds beat their category median over{' '}
                        {panel.period === '3Y' ? '3 years' : '5 years'}
                      </p>
                    </>
                  ) : (
                    <p className="py-4 text-sm text-muted">
                      Not enough active schemes with {panel.period} NAV history across peer categories (minimum 4 peers required).
                    </p>
                  )}
                </article>
              );
            })}
          </div>

          {typeof evaluatedPeers === 'number' && evaluatedPeers > 0 && (
            <p className="text-xs text-muted">
              Computed live from {evaluatedPeers.toLocaleString('en-IN')} active peer scheme NAV histories across established Indian AMCs in this fund house&apos;s categories via MFapi (minimum 4 peers per category required).
            </p>
          )}
        </div>
      ) : null}
    </section>
  );
}
