import {
  FUND_HOUSE_CATEGORY_COLORS,
  type FundHouseCategoryAllocationItem,
  type FundHouseTopSubCategoryItem,
} from '@/types/fundHouse';

interface FundHouseCategoryAllocationProps {
  allocation: FundHouseCategoryAllocationItem[];
  topSubCategories: FundHouseTopSubCategoryItem[];
}

export function FundHouseCategoryAllocation({
  allocation,
  topSubCategories,
}: FundHouseCategoryAllocationProps) {
  const maxSubShare = Math.max(...topSubCategories.map((s) => s.fundSharePct), 1);

  return (
    <section
      aria-labelledby="category-allocation-heading"
      className="rounded-2xl border border-border-warm bg-surface p-6 space-y-5"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2
          id="category-allocation-heading"
          className="text-lg font-bold tracking-tight text-ink"
        >
          Where its funds sit
        </h2>
        <span className="text-xs text-muted">
          Share of unique open-ended funds (AUM unavailable in live NAV feed)
        </span>
      </div>

      {/* Full-Width Stacked Horizontal Bar */}
      <div
        className="flex h-4 w-full overflow-hidden rounded-full bg-cream-subtle"
        role="img"
        aria-label={allocation
          .map((item) => `${item.category}: ${item.fundCount} funds (${item.fundSharePct.toFixed(1)}%)`)
          .join(', ')}
      >
        {allocation.map((item) => (
          <div
            key={item.category}
            style={{
              width: `${item.fundSharePct}%`,
              backgroundColor: FUND_HOUSE_CATEGORY_COLORS[item.category],
            }}
            title={`${item.category}: ${item.fundCount} funds (${item.fundSharePct.toFixed(1)}%)`}
            className="h-full transition-all duration-300"
          />
        ))}
      </div>

      {/* 3-Column Legend Grid matching screenshot */}
      <div className="grid grid-cols-1 gap-x-8 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
        {allocation.map((item) => (
          <div
            key={item.category}
            className="flex items-center justify-between gap-3 text-sm"
          >
            <div className="flex min-w-0 items-center gap-2">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: FUND_HOUSE_CATEGORY_COLORS[item.category] }}
                aria-hidden="true"
              />
              <span className="truncate font-semibold text-ink">{item.category}</span>
              <span className="shrink-0 text-xs text-muted">
                {item.fundCount} {item.fundCount === 1 ? 'fund' : 'funds'}
              </span>
            </div>
            <span className="shrink-0 font-bold tabular-nums text-ink">
              {item.fundSharePct.toFixed(1)}%
            </span>
          </div>
        ))}
      </div>

      {/* Full-Width Top Categories Horizontal Rows underneath */}
      <div className="border-t border-border-warm pt-5 space-y-3.5">
        <h3 className="text-sm font-bold text-ink">
          Top categories by fund count
        </h3>
        <div className="space-y-3">
          {topSubCategories.map((sub) => {
            const barWidth = Math.max((sub.fundSharePct / maxSubShare) * 100, 3);
            return (
              <div
                key={sub.subCategory}
                className="grid grid-cols-1 items-center gap-2 sm:grid-cols-[220px_1fr_115px] sm:gap-4"
              >
                <span
                  className="truncate text-sm text-muted-strong"
                  title={`${sub.category} · ${sub.subCategory}`}
                >
                  <span className="font-medium text-ink">{sub.category}</span>
                  <span className="text-muted"> · {sub.subCategory}</span>
                </span>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-cream-subtle">
                  <div
                    className="h-full rounded-full bg-forest transition-all duration-300"
                    style={{ width: `${barWidth}%` }}
                  />
                </div>
                <span className="text-xs font-medium tabular-nums text-ink sm:text-right whitespace-nowrap">
                  {sub.fundCount} {sub.fundCount === 1 ? 'fund' : 'funds'} · {Math.round(sub.fundSharePct)}%
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
