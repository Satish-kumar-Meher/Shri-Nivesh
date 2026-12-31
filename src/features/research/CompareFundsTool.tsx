import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, X } from 'lucide-react';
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
import {
  POPULAR_RESEARCH_PRESETS,
  RESEARCH_SERIES_COLORS,
  useSchemeDetailsBatch,
} from './useSchemeDetailsBatch';
import { buildComparisonAnalysis, downloadCsvFile } from '@/utils/researchMath';
import { formatCompactINR, formatINR, formatNav, formatPercent } from '@/utils/currency';
import { formatDisplayDate } from '@/utils/date';
import { cn } from '@/utils/cn';
import type { DirectoryScheme } from '@/types';

const DEFAULT_COMPARE_CODES = ['122639', '120716'];

export function CompareFundsTool() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialCodes = (searchParams.get('funds') ?? '')
    .split(',')
    .map((c) => c.trim())
    .filter((c) => /^\d{4,8}$/.test(c));

  const selectedCodes =
    initialCodes.length > 0 ? initialCodes.slice(0, 4) : DEFAULT_COMPARE_CODES;

  const [planFilter, setPlanFilter] = useState<'All' | 'Direct' | 'Regular'>('Direct');
  const [startingAmount, setStartingAmount] = useState(searchParams.get('amt') ?? '10000');
  const [monthlySip, setMonthlySip] = useState(searchParams.get('sip') ?? '5000');
  const [customStart, setCustomStart] = useState(searchParams.get('start') ?? '');
  const [customEnd, setCustomEnd] = useState(searchParams.get('end') ?? '');

  const updateCodes = (nextCodes: string[]) => {
    const next = new URLSearchParams(searchParams);
    if (nextCodes.length > 0) next.set('funds', nextCodes.join(','));
    else next.delete('funds');
    setSearchParams(next, { replace: true });
  };

  const handleAddScheme = (scheme: DirectoryScheme) => {
    if (selectedCodes.includes(scheme.schemeCode) || selectedCodes.length >= 4) return;
    updateCodes([...selectedCodes, scheme.schemeCode]);
  };

  const handleRemoveScheme = (code: string) => {
    updateCodes(selectedCodes.filter((c) => c !== code));
  };

  const { details, isLoading, failedCodes } = useSchemeDetailsBatch(selectedCodes);

  const parsedAmount = Math.max(100, Number.parseFloat(startingAmount) || 10000);
  const parsedSip = Math.max(0, Number.parseFloat(monthlySip) || 0);

  const comparison = useMemo(() => {
    return buildComparisonAnalysis(
      details.map((d) => ({
        schemeCode: d.scheme.schemeCode,
        label: d.scheme.fullName,
        points: d.points,
      })),
      parsedAmount,
      customStart || undefined,
      customEnd || undefined,
      parsedSip
    );
  }, [details, parsedAmount, customStart, customEnd, parsedSip]);

  const bestCagr = useMemo(() => {
    if (!comparison || comparison.summaries.length < 2) return null;
    const valid = comparison.summaries.filter((s) => s.cagrPct !== null);
    if (valid.length < 2) return null;
    return valid.reduce((a, b) => ((b.cagrPct ?? -Infinity) > (a.cagrPct ?? -Infinity) ? b : a));
  }, [comparison]);

  const lowestDd = useMemo(() => {
    if (!comparison || comparison.summaries.length < 2) return null;
    const valid = comparison.summaries.filter((s) => s.maxDrawdownPct !== null);
    if (valid.length < 2) return null;
    return valid.reduce((a, b) =>
      (b.maxDrawdownPct ?? -Infinity) > (a.maxDrawdownPct ?? -Infinity) ? b : a
    );
  }, [comparison]);

  const handleExportCsv = () => {
    if (!comparison) return;
    downloadCsvFile(
      'shrinivesh-fund-comparison.csv',
      [
        'Scheme Code',
        'Scheme Name',
        'Common Start',
        'Common End',
        'Start NAV',
        'End NAV',
        `Growth of INR ${parsedAmount}`,
        'Absolute Return %',
        'CAGR %',
        'Ann. Volatility %',
        'Max Drawdown %',
        'SIP XIRR %',
      ],
      comparison.summaries.map((s) => [
        s.schemeCode,
        s.label,
        s.startDate,
        s.endDate,
        s.startNav.toFixed(4),
        s.endNav.toFixed(4),
        s.endingValue.toFixed(2),
        s.absoluteReturnPct?.toFixed(2) ?? '',
        s.cagrPct?.toFixed(2) ?? '',
        s.volatilityPct?.toFixed(2) ?? '',
        s.maxDrawdownPct?.toFixed(2) ?? '',
        s.sipXirrPct?.toFixed(2) ?? '',
      ])
    );
  };

  return (
    <ResearchToolShell
      eyebrow="Research Tool · Multi-Scheme Comparison"
      title="Compare mutual funds"
      description="Put up to four mutual fund schemes side by side over their shared overlapping NAV history to compare growth, annualized returns, volatility, drawdown, and monthly SIP outcomes."
      dataSourceLabel="Official AMFI NAVAll.txt + MFapi.in Historical Daily NAVs"
      pdfFileName="shrinivesh-fund-comparison.pdf"
      pdfDisabled={!comparison}
      getPdfSections={() =>
        comparison
          ? [
              {
                type: 'summary',
                title: 'User Inputs',
                items: [
                  { label: 'Plan Filter', value: planFilter },
                  { label: 'Initial Investment', value: formatINR(parsedAmount) },
                  { label: 'Schemes Compared', value: String(comparison.summaries.length) },
                  {
                    label: 'Shared Window',
                    value: `${comparison.summaries[0]?.startDate ?? ''} to ${comparison.summaries[0]?.endDate ?? ''}`,
                  },
                ],
              },
              {
                type: 'table',
                title: 'Scheme Comparison Summary',
                headers: [
                  'Scheme',
                  'Window',
                  `Value of ${formatINR(parsedAmount)}`,
                  'Abs. Return',
                  'CAGR',
                  'Volatility',
                  'Max DD',
                  'SIP XIRR',
                ],
                rows: comparison.summaries.map((s) => [
                  s.label,
                  `${s.startDate} to ${s.endDate}`,
                  formatINR(s.endingValue),
                  s.absoluteReturnPct !== null ? `${s.absoluteReturnPct.toFixed(2)}%` : 'N/A',
                  s.cagrPct !== null ? `${s.cagrPct.toFixed(2)}%` : 'N/A',
                  s.volatilityPct !== null ? `${s.volatilityPct.toFixed(2)}%` : 'N/A',
                  s.maxDrawdownPct !== null ? `${s.maxDrawdownPct.toFixed(2)}%` : 'N/A',
                  s.sipXirrPct !== null ? `${s.sipXirrPct.toFixed(2)}%` : 'N/A',
                ]),
              },
            ]
          : []
      }
      headerActions={
        comparison ? (
          <Button variant="secondary" size="sm" onClick={handleExportCsv}>
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Export CSV</span>
          </Button>
        ) : null
      }
      methodologyPoints={[
        'Schemes are aligned strictly to their shared overlapping date window (latest inception date through earliest latest NAV date) so every metric is genuinely apples-to-apples.',
        'Investment growth curve rebases every scheme to the same starting rupee amount on the common start date using forward-filled business-day NAVs.',
        'CAGR uses Actual/365.25 day count convention and is shown only when the common window spans at least 360 days.',
        'Monthly SIP comparison simulates equal ₹ monthly installments on the 5th of each month inside the exact same overlapping window, reporting bracketed XIRR.',
      ]}
      assumptions={[
        'Results exclude exit loads, stamp duty (0.005%), and capital gains taxes.',
        'IDCW payouts are not reinvested automatically in raw NAV series; use Growth plans for accurate performance comparisons.',
      ]}
    >
      {/* Controls */}
      <div className="rounded-xl border border-border-warm bg-surface p-4 sm:p-5 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex-1 min-w-0">
            <SchemePicker
              label="Add a fund to compare (up to 4)"
              planFilter={planFilter}
              growthOnly
              selectedCodes={selectedCodes}
              maxSchemes={4}
              onSelect={handleAddScheme}
              quickSuggestions={POPULAR_RESEARCH_PRESETS}
            />
          </div>
          <Tabs
            variant="segmented"
            ariaLabel="Filter scheme search by plan"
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

        {/* Selected Chips */}
        {selectedCodes.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {selectedCodes.map((code, idx) => {
              const found = details.find((d) => d.scheme.schemeCode === code);
              const color = RESEARCH_SERIES_COLORS[idx % RESEARCH_SERIES_COLORS.length];
              return (
                <div
                  key={code}
                  className="inline-flex max-w-full items-center gap-2 rounded-lg border border-border-warm bg-cream-subtle px-3 py-1.5 text-xs"
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: color }}
                    aria-hidden="true"
                  />
                  <span className="max-w-[340px] truncate font-medium text-ink">
                    {found ? found.scheme.fullName : `AMFI #${code}`}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemoveScheme(code)}
                    aria-label={`Remove ${found ? found.scheme.fullName : code}`}
                    className="rounded p-0.5 text-muted hover:bg-cream hover:text-ink"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              );
            })}
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 border-t border-border-warm pt-4">
          <Input
            label="Starting investment (₹)"
            type="number"
            min={100}
            step={1000}
            value={startingAmount}
            onChange={(e) => setStartingAmount(e.target.value)}
          />
          <Input
            label="Monthly SIP comparison (₹)"
            type="number"
            min={0}
            step={1000}
            value={monthlySip}
            onChange={(e) => setMonthlySip(e.target.value)}
          />
          <Input
            label="Custom start date (optional)"
            type="date"
            value={customStart}
            onChange={(e) => setCustomStart(e.target.value)}
          />
          <Input
            label="Custom end date (optional)"
            type="date"
            value={customEnd}
            onChange={(e) => setCustomEnd(e.target.value)}
          />
        </div>
      </div>

      {failedCodes.length > 0 ? (
        <p className="rounded-lg border border-gold/40 bg-gold/10 px-4 py-2.5 text-xs text-ink">
          Unable to load history for AMFI code(s): {failedCodes.join(', ')}. Showing available funds only.
        </p>
      ) : null}

      {isLoading ? (
        <TableSkeleton rows={5} />
      ) : !comparison ? (
        <EmptyState
          title="Select at least one scheme with overlapping history"
          description="Add 1 to 4 mutual funds using the search box above, or widen your custom start and end dates."
        />
      ) : (
        <div className="space-y-6">
          {/* Summary KPI Row */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <FinancialMetricCard
              label="Common Window"
              value={`${(comparison.daysSpan / 365.25).toFixed(1)} yrs`}
              subtitle={`${formatDisplayDate(comparison.commonStartDate)} – ${formatDisplayDate(comparison.commonEndDate)}`}
            />
            <FinancialMetricCard
              label="Schemes Compared"
              value={`${comparison.summaries.length}`}
              subtitle={`Rebased to ${formatINR(parsedAmount)}`}
            />
            <FinancialMetricCard
              label="Highest Common CAGR"
              value={bestCagr ? formatPercent(bestCagr.cagrPct, { signed: true }) : '—'}
              subtitle={bestCagr ? bestCagr.label : 'Add 2+ funds with ≥1Y overlap'}
              tone={bestCagr && (bestCagr.cagrPct ?? 0) >= 0 ? 'positive' : 'default'}
            />
            <FinancialMetricCard
              label="Smallest Max Drawdown"
              value={lowestDd ? formatPercent(lowestDd.maxDrawdownPct) : '—'}
              subtitle={lowestDd ? lowestDd.label : 'Add 2+ funds to compare'}
            />
          </div>

          {/* Growth Chart */}
          <ChartContainer
            title={`Growth of ${formatINR(parsedAmount)} Over Common Period`}
            subtitle={`Aligned NAV history from ${formatDisplayDate(comparison.commonStartDate)} to ${formatDisplayDate(comparison.commonEndDate)}`}
            heightClass="h-72 sm:h-80"
            provenance="All curves start at the exact same rupee amount on the common start date. Benchmark indices omitted unless officially sourced."
          >
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={comparison.chartSeries} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
                <CartesianGrid stroke="#e8e0d4" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="date"
                  tickFormatter={(val: string) =>
                    comparison.daysSpan > 730
                      ? `${formatDisplayDate(val).split(' ')[1]} '${val.slice(2, 4)}`
                      : formatDisplayDate(val).replace(/\s+\d{4}$/, '')
                  }
                  tick={{ fill: '#77766d', fontSize: 11 }}
                  tickLine={false}
                  axisLine={{ stroke: '#e8e0d4' }}
                  minTickGap={55}
                />
                <YAxis
                  tickFormatter={(val: number) => formatCompactINR(val)}
                  tick={{ fill: '#77766d', fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  width={72}
                />
                <Tooltip
                  labelFormatter={(label: unknown) =>
                    typeof label === 'string' ? formatDisplayDate(label) : String(label ?? '')
                  }
                  formatter={(value: unknown, name: unknown) => [
                    typeof value === 'number' ? formatINR(value) : String(value ?? ''),
                    String(name ?? ''),
                  ]}
                  contentStyle={{
                    backgroundColor: '#ffffff',
                    borderColor: '#e8e0d4',
                    borderRadius: '8px',
                    fontSize: '12px',
                    color: '#26352e',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                {comparison.summaries.map((s, idx) => (
                  <Line
                    key={s.schemeCode}
                    type="monotone"
                    dataKey={s.schemeCode}
                    name={s.label}
                    stroke={RESEARCH_SERIES_COLORS[idx % RESEARCH_SERIES_COLORS.length]}
                    strokeWidth={2}
                    dot={false}
                    isAnimationActive={false}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </ChartContainer>

          {/* Side-by-Side Comparison Table */}
          <div className="rounded-xl border border-border-warm bg-surface overflow-hidden">
            <div className="border-b border-border-warm px-4 py-4 sm:px-6">
              <h2 className="text-base font-semibold text-ink">Aligned Performance &amp; Risk Summary</h2>
              <p className="mt-0.5 text-xs text-muted">
                Best values highlighted only where 2 or more schemes share the exact same observation window.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="border-b border-border-warm bg-cream-subtle text-xs font-semibold text-muted-strong">
                  <tr>
                    <th className="px-4 py-3 sm:px-6">Scheme</th>
                    <th className="px-4 py-3 text-right whitespace-nowrap">Start / End NAV</th>
                    <th className="px-4 py-3 text-right whitespace-nowrap">Ending Value</th>
                    <th className="px-4 py-3 text-right whitespace-nowrap">Abs. Return</th>
                    <th className="px-4 py-3 text-right whitespace-nowrap">CAGR</th>
                    <th className="px-4 py-3 text-right whitespace-nowrap">Ann. Volatility</th>
                    <th className="px-4 py-3 text-right whitespace-nowrap">Max Drawdown</th>
                    <th className="px-4 py-3 text-right whitespace-nowrap sm:px-6">
                      SIP XIRR ({formatINR(parsedSip)}/m)
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-warm">
                  {comparison.summaries.map((s, idx) => {
                    const isBestCagr = bestCagr?.schemeCode === s.schemeCode;
                    const isBestDd = lowestDd?.schemeCode === s.schemeCode;
                    return (
                      <tr key={s.schemeCode} className="hover:bg-cream-subtle/60">
                        <td className="px-4 py-3 sm:px-6 max-w-[260px]">
                          <div className="flex items-start gap-2">
                            <span
                              className="mt-1.5 h-2.5 w-2.5 rounded-full shrink-0"
                              style={{
                                backgroundColor:
                                  RESEARCH_SERIES_COLORS[idx % RESEARCH_SERIES_COLORS.length],
                              }}
                              aria-hidden="true"
                            />
                            <div className="min-w-0">
                              <Link
                                to={`/mutual-funds/${s.schemeCode}`}
                                className="font-medium text-forest hover:underline leading-snug block"
                              >
                                {s.label}
                              </Link>
                              <span className="text-[11px] font-mono text-muted">
                                #{s.schemeCode}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right text-xs text-muted-strong tabular-nums whitespace-nowrap">
                          {formatNav(s.startNav)}
                          <span className="block text-[11px] text-muted">{formatNav(s.endNav)}</span>
                        </td>
                        <td className="px-4 py-3 text-right font-semibold text-ink tabular-nums whitespace-nowrap">
                          {formatINR(s.endingValue)}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums whitespace-nowrap text-xs font-medium">
                          {formatPercent(s.absoluteReturnPct, { signed: true })}
                        </td>
                        <td
                          className={cn(
                            'px-4 py-3 text-right tabular-nums whitespace-nowrap font-semibold',
                            isBestCagr ? 'text-forest bg-forest/5' : 'text-ink'
                          )}
                        >
                          {formatPercent(s.cagrPct, { signed: true })}
                          {isBestCagr ? (
                            <span className="block text-[10px] font-medium text-forest">Best</span>
                          ) : null}
                        </td>
                        <td className="px-4 py-3 text-right text-xs text-muted-strong tabular-nums whitespace-nowrap">
                          {formatPercent(s.volatilityPct)}
                        </td>
                        <td
                          className={cn(
                            'px-4 py-3 text-right text-xs tabular-nums whitespace-nowrap font-medium',
                            isBestDd ? 'text-forest bg-forest/5' : 'text-[#9e3f3b]'
                          )}
                        >
                          {formatPercent(s.maxDrawdownPct)}
                        </td>
                        <td className="px-4 py-3 text-right text-xs font-semibold text-ink tabular-nums whitespace-nowrap sm:px-6">
                          {s.sipXirrPct !== null ? formatPercent(s.sipXirrPct, { signed: true }) : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Calendar-Year Matrix */}
          {comparison.yearlyReturns.length > 0 ? (
            <div className="rounded-xl border border-border-warm bg-surface overflow-hidden">
              <div className="border-b border-border-warm px-4 py-4 sm:px-6">
                <h2 className="text-base font-semibold text-ink">Year-by-Year Returns (%)</h2>
                <p className="mt-0.5 text-xs text-muted">
                  Absolute return within each calendar year inside the shared window (partial for start/current year).
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead className="border-b border-border-warm bg-cream-subtle text-xs font-semibold text-muted-strong">
                    <tr>
                      <th className="px-4 py-2.5 sm:px-6">Year</th>
                      {comparison.summaries.map((s) => (
                        <th key={s.schemeCode} className="px-4 py-2.5 text-right max-w-[180px] truncate">
                          {s.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-warm">
                    {comparison.yearlyReturns.map((row) => (
                      <tr key={row.year} className="hover:bg-cream-subtle/60">
                        <td className="px-4 py-2.5 font-medium text-ink sm:px-6 tabular-nums">
                          {row.year}
                        </td>
                        {comparison.summaries.map((s) => {
                          const val = row.values[s.schemeCode];
                          return (
                            <td
                              key={s.schemeCode}
                              className={cn(
                                'px-4 py-2.5 text-right text-xs font-medium tabular-nums whitespace-nowrap',
                                val === null
                                  ? 'text-muted'
                                  : val >= 0
                                    ? 'text-forest'
                                    : 'text-[#9e3f3b]'
                              )}
                            >
                              {val !== null ? formatPercent(val, { signed: true }) : '—'}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </ResearchToolShell>
  );
}
