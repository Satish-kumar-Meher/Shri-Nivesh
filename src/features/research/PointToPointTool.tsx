import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, FileDown } from 'lucide-react';
import {
  Button,
  ChartContainer,
  EmptyState,
  FinancialMetricCard,
  Input,
  TableSkeleton,
  Tabs,
} from '@/components/ui';
import { ResearchToolShell } from './ResearchToolShell';
import { SchemePicker } from './SchemePicker';
import { POPULAR_RESEARCH_PRESETS, useSchemeDetailsBatch } from './useSchemeDetailsBatch';
import { calculatePointToPointReturns, downloadCsvFile } from '@/utils/researchMath';
import { generateShriNiveshPdf } from '@/utils/shriNiveshPdf';
import { formatCompactINR, formatINR, formatNav, formatPercent } from '@/utils/currency';
import { formatDisplayDate } from '@/utils/date';
import type { DirectoryScheme } from '@/types';

export function PointToPointTool() {
  const [searchParams, setSearchParams] = useSearchParams();
  const schemeCode = searchParams.get('fund') ?? '122639';
  const [planFilter, setPlanFilter] = useState<'All' | 'Direct' | 'Regular'>('Direct');
  const [amount, setAmount] = useState(searchParams.get('amt') ?? '100000');
  const [startDate, setStartDate] = useState(searchParams.get('start') ?? '2021-01-01');
  const [endDate, setEndDate] = useState(searchParams.get('end') ?? '');

  const { details, isLoading } = useSchemeDetailsBatch([schemeCode]);
  const detail = details[0] ?? null;

  const effectiveEnd = endDate || detail?.latestDate || '';
  const parsedAmount = Math.max(100, Number.parseFloat(amount) || 100000);

  const result = useMemo(() => {
    if (!detail || !startDate || !effectiveEnd) return null;
    return calculatePointToPointReturns(detail.points, startDate, effectiveEnd, parsedAmount);
  }, [detail, startDate, effectiveEnd, parsedAmount]);

  const handleSelectScheme = (s: DirectoryScheme) => {
    const next = new URLSearchParams(searchParams);
    next.set('fund', s.schemeCode);
    setSearchParams(next, { replace: true });
  };

  const handleDownloadSummary = () => {
    if (!detail || !result) return;
    downloadCsvFile(
      `shrinivesh-p2p-${detail.scheme.schemeCode}.csv`,
      ['Metric', 'Value'],
      [
        ['Scheme', detail.scheme.fullName],
        ['AMFI Code', detail.scheme.schemeCode],
        ['Requested Start Date', result.requestedStartDate],
        ['Actual Start NAV Date', result.actualStartDate],
        ['Start NAV', result.startNav.toFixed(4)],
        ['Requested End Date', result.requestedEndDate],
        ['Actual End NAV Date', result.actualEndDate],
        ['End NAV', result.endNav.toFixed(4)],
        ['Amount Invested (INR)', result.investedAmount.toFixed(2)],
        ['Units Allotted', result.unitsPurchased.toFixed(4)],
        ['Ending Value (INR)', result.endingValue.toFixed(2)],
        ['Gain / Loss (INR)', result.gain.toFixed(2)],
        ['Absolute Return %', result.absoluteReturnPct.toFixed(2)],
        ['CAGR % (if >= 365d)', result.cagrPct !== null ? result.cagrPct.toFixed(2) : 'N/A'],
        ['Duration (Days)', result.daysHeld],
      ]
    );
  };

  const handleDownloadPdf = () => {
    if (!detail || !result) return;
    void generateShriNiveshPdf({
      fileName: `shrinivesh-p2p-${detail.scheme.schemeCode}.pdf`,
      eyebrow: 'Research Tool · Custom Date Range',
      reportTitle: 'Point-to-Point Returns Report',
      reportSubtitle: detail.scheme.fullName,
      sections: [
        {
          type: 'summary',
          title: 'Return Summary',
          items: [
            { label: 'Scheme', value: `${detail.scheme.fullName} (${detail.scheme.schemeCode})` },
            { label: 'Holding Period', value: `${result.actualStartDate} to ${result.actualEndDate} (${result.daysHeld} days)` },
            { label: 'Start / End NAV', value: `${result.startNav.toFixed(4)} / ${result.endNav.toFixed(4)}` },
            { label: 'Units Allotted', value: result.unitsPurchased.toFixed(4) },
            { label: 'Amount Invested', value: formatINR(result.investedAmount) },
            { label: 'Ending Value', value: formatINR(result.endingValue) },
            { label: 'Gain / Loss', value: formatINR(result.gain) },
            {
              label: 'Absolute / CAGR',
              value: `${result.absoluteReturnPct.toFixed(2)}% / ${result.cagrPct !== null ? `${result.cagrPct.toFixed(2)}%` : 'N/A'}`,
            },
          ],
        },
      ],
      notes: ['Data source: Official AMFI NAVAll.txt + MFapi.in Historical Daily NAVs.'],
    });
  };

  return (
    <ResearchToolShell
      eyebrow="Research Tool · Custom Date Range"
      title="Returns between two dates"
      description="Compute exact holiday-adjusted point-to-point NAV returns, investment value, absolute gain, and annualized CAGR between any two custom dates."
      dataSourceLabel="Official AMFI NAVAll.txt + MFapi.in Historical Daily NAVs"
      headerActions={
        result ? (
          <>
            <Button variant="secondary" size="sm" onClick={handleDownloadSummary}>
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Download Summary CSV</span>
            </Button>
            <Button variant="secondary" size="sm" onClick={handleDownloadPdf}>
              <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Download PDF</span>
            </Button>
          </>
        ) : null
      }
      methodologyPoints={[
        'If your requested start date falls on a weekend or market holiday, it snaps forward to the next available business-day NAV (purchase date policy).',
        'If your requested end date falls on a weekend or market holiday, it snaps backward to the last available business-day NAV (valuation date policy).',
        'CAGR is reported strictly for holding periods of 365 days or longer using Actual/365.25 day count.',
      ]}
      assumptions={[
        'Calculations exclude exit loads, stamp duty (0.005%), and taxes.',
        'Start date must be on or after the scheme’s earliest available NAV record and strictly before the end date.',
      ]}
    >
      <div className="rounded-xl border border-border-warm bg-surface p-4 sm:p-5 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex-1 min-w-0">
            <SchemePicker
              label="Select mutual fund scheme"
              planFilter={planFilter}
              growthOnly
              selectedCodes={[schemeCode]}
              maxSchemes={4}
              onSelect={handleSelectScheme}
              quickSuggestions={POPULAR_RESEARCH_PRESETS}
            />
          </div>
          <Tabs
            variant="segmented"
            ariaLabel="Plan filter"
            value={planFilter}
            onChange={setPlanFilter}
            className="self-start shrink-0 sm:mt-6"
            options={[
              { value: 'Direct', label: 'Direct' },
              { value: 'Regular', label: 'Regular' },
              { value: 'All', label: 'All' },
            ]}
          />
        </div>

        {detail ? (
          <p className="rounded-lg border border-border-warm bg-cream-subtle px-3.5 py-2 text-xs text-ink">
            Active scheme:{' '}
            <span className="font-semibold text-forest">{detail.scheme.fullName}</span> · History:{' '}
            {formatDisplayDate(detail.inceptionDate)} to {formatDisplayDate(detail.latestDate)}
          </p>
        ) : null}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 border-t border-border-warm pt-4">
          <Input
            label="Investment amount (₹)"
            type="number"
            min={100}
            step={1000}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
          <Input
            label="Start date"
            type="date"
            min={detail?.inceptionDate ?? undefined}
            max={detail?.latestDate ?? undefined}
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
          <Input
            label="End date"
            type="date"
            min={startDate || detail?.inceptionDate || undefined}
            max={detail?.latestDate ?? undefined}
            value={effectiveEnd}
            onChange={(e) => setEndDate(e.target.value)}
          />
        </div>
      </div>

      {isLoading ? (
        <TableSkeleton rows={4} />
      ) : !result ? (
        <EmptyState
          title="Adjust date range to match scheme history"
          description={
            detail
              ? `Choose a start date on or after ${formatDisplayDate(detail.inceptionDate)} and an end date up to ${formatDisplayDate(detail.latestDate)}.`
              : 'Select a valid mutual fund scheme above.'
          }
        />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <FinancialMetricCard
              label="Ending Value"
              value={formatINR(result.endingValue)}
              subtitle={`${formatINR(result.investedAmount)} invested (${result.unitsPurchased.toFixed(3)} units)`}
            />
            <FinancialMetricCard
              label="Absolute Return"
              value={formatPercent(result.absoluteReturnPct, { signed: true })}
              subtitle={`Net ${result.gain >= 0 ? 'gain' : 'loss'}: ${formatINR(result.gain)}`}
              tone={result.gain >= 0 ? 'positive' : 'negative'}
            />
            <FinancialMetricCard
              label={result.cagrPct !== null ? 'CAGR (p.a.)' : 'Annualized (Simple)'}
              value={
                result.cagrPct !== null
                  ? formatPercent(result.cagrPct, { signed: true })
                  : formatPercent(result.annualizedSimplePct, { signed: true })
              }
              subtitle={
                result.cagrPct !== null
                  ? 'Compounded annually (≥ 1 yr)'
                  : 'Simple rate (< 1 yr window)'
              }
              tone={(result.cagrPct ?? result.annualizedSimplePct ?? 0) >= 0 ? 'positive' : 'negative'}
            />
            <FinancialMetricCard
              label="Holding Duration"
              value={`${result.daysHeld.toLocaleString('en-IN')} days`}
              subtitle={`${result.yearsHeld.toFixed(2)} years`}
            />
          </div>

          <div className="rounded-xl border border-border-warm bg-surface p-4 sm:p-5 grid grid-cols-1 gap-4 sm:grid-cols-2 text-xs">
            <div className="rounded-lg border border-border-warm bg-cream-subtle p-3.5">
              <p className="text-muted">Purchase / Start NAV</p>
              <p className="mt-1 text-base font-semibold text-ink tabular-nums">
                {formatNav(result.startNav)}
              </p>
              <p className="mt-0.5 text-muted">
                Actual business day: {formatDisplayDate(result.actualStartDate)}
                {result.actualStartDate !== result.requestedStartDate
                  ? ` (snapped from ${formatDisplayDate(result.requestedStartDate)})`
                  : ''}
              </p>
            </div>
            <div className="rounded-lg border border-border-warm bg-cream-subtle p-3.5">
              <p className="text-muted">Valuation / End NAV</p>
              <p className="mt-1 text-base font-semibold text-ink tabular-nums">
                {formatNav(result.endNav)}
              </p>
              <p className="mt-0.5 text-muted">
                Actual business day: {formatDisplayDate(result.actualEndDate)}
                {result.actualEndDate !== result.requestedEndDate
                  ? ` (snapped from ${formatDisplayDate(result.requestedEndDate)})`
                  : ''}
              </p>
            </div>
          </div>

          <ChartContainer
            title="Investment Value Between Selected Dates"
            subtitle={`${formatDisplayDate(result.actualStartDate)} to ${formatDisplayDate(result.actualEndDate)}`}
            heightClass="h-72"
            provenance={detail?.source || 'AMFI / MFapi.in'}
          >
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={result.chartSeries} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
                <defs>
                  <linearGradient id="p2pFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#193d35" stopOpacity={0.16} />
                    <stop offset="95%" stopColor="#193d35" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#e8e0d4" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="date"
                  tickFormatter={(v: string) => formatDisplayDate(v).replace(/\s+\d{4}$/, '')}
                  tick={{ fill: '#77766d', fontSize: 11 }}
                  tickLine={false}
                  axisLine={{ stroke: '#e8e0d4' }}
                  minTickGap={52}
                />
                <YAxis
                  tickFormatter={(v: number) => formatCompactINR(v)}
                  tick={{ fill: '#77766d', fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  width={72}
                />
                <Tooltip
                  labelFormatter={(label: unknown) =>
                    typeof label === 'string' ? formatDisplayDate(label) : String(label ?? '')
                  }
                  formatter={(val: unknown) => [
                    typeof val === 'number' ? formatINR(val) : String(val ?? ''),
                    'Value',
                  ]}
                  contentStyle={{
                    backgroundColor: '#ffffff',
                    borderColor: '#e8e0d4',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="value"
                  stroke="#193d35"
                  strokeWidth={2}
                  fill="url(#p2pFill)"
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </ChartContainer>
        </div>
      )}
    </ResearchToolShell>
  );
}
