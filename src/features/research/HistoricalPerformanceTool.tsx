import { useState } from 'react';
import { ResearchToolShell } from '@/features/research/ResearchToolShell';
import { SchemePicker } from '@/features/research/SchemePicker';
import {
  POPULAR_RESEARCH_PRESETS,
  useSchemeDetailsBatch,
} from '@/features/research/useSchemeDetailsBatch';
import { SchemeReturnsTab } from '@/features/mutual-funds/SchemeReturnsTab';
import { Skeleton } from '@/components/ui/Skeleton';
import { ErrorState } from '@/components/ui/ErrorState';
import { formatNav } from '@/utils/currency';
import { formatDisplayDate } from '@/utils/date';

export function HistoricalPerformanceTool() {
  const [schemeCode, setSchemeCode] = useState(POPULAR_RESEARCH_PRESETS[0].schemeCode);
  const { details, isLoading, failedCodes } = useSchemeDetailsBatch([schemeCode]);
  const activeScheme = details[0];

  return (
    <ResearchToolShell
      title="Historical Fund Performance"
      eyebrow="Performance Analysis"
      description="Inspect trailing returns, calendar-year performance bars, and actual NAV-based historical SIP or lumpsum simulations for any mutual fund scheme."
      dataSourceLabel="Official AMFI / MFapi historical daily NAV series."
      methodologyPoints={[
        'Trailing returns of 1 year and longer are annualized using compound annual growth rate (CAGR) over exact calendar days divided by 365.',
        'Shorter trailing periods (under 1 year) display absolute percentage change between the matched historical NAV dates.',
        'Calendar-year return bars compare year-end NAV against the prior year-end NAV (partial for inception year and current year-to-date).',
      ]}
      assumptions={[
        'Historical unit allotments assume zero exit load, zero stamp duty (0.005%), and pre-tax growth.',
        'Non-trading days (weekends and market holidays) snap forward to the next available published NAV date.',
      ]}
    >
      <div className="rounded-xl border border-border-warm bg-surface p-4 sm:p-5 space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div className="w-full max-w-xl">
            <SchemePicker
              label="Select mutual fund scheme"
              placeholder="Search scheme name, AMC, or AMFI code..."
              selectedCodes={[schemeCode]}
              maxSchemes={4}
              onSelect={(item) => setSchemeCode(item.schemeCode)}
            />
          </div>
          {activeScheme ? (
            <div className="text-left lg:text-right">
              <p className="text-xs font-medium text-ink">{activeScheme.scheme.schemeName}</p>
              <p className="text-[11px] text-muted tabular-nums">
                AMFI {activeScheme.scheme.schemeCode} · Latest NAV{' '}
                {activeScheme.points.length > 0
                  ? `${formatNav(activeScheme.points[activeScheme.points.length - 1].nav)} (${formatDisplayDate(activeScheme.points[activeScheme.points.length - 1].date)})`
                  : 'N/A'}
              </p>
            </div>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-medium text-muted">Quick select:</span>
          {POPULAR_RESEARCH_PRESETS.map((preset) => (
            <button
              key={preset.schemeCode}
              type="button"
              onClick={() => setSchemeCode(preset.schemeCode)}
              className={
                schemeCode === preset.schemeCode
                  ? 'rounded-full border border-forest bg-forest px-2.5 py-1 text-xs font-medium text-white'
                  : 'rounded-full border border-border-warm bg-cream-subtle px-2.5 py-1 text-xs font-medium text-ink hover:border-forest/50 transition-colors'
              }
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {isLoading && !activeScheme ? (
        <div className="space-y-4">
          <Skeleton className="h-56 w-full rounded-xl" />
          <Skeleton className="h-64 w-full rounded-xl" />
        </div>
      ) : failedCodes.length > 0 && !activeScheme ? (
        <ErrorState
          title="Unable to load scheme NAV history"
          message={`Could not fetch historical NAV records for AMFI code ${schemeCode}. Please select another scheme.`}
        />
      ) : activeScheme ? (
        <SchemeReturnsTab
          key={activeScheme.scheme.schemeCode}
          points={activeScheme.points}
          source={activeScheme.source}
        />
      ) : null}
    </ResearchToolShell>
  );
}
