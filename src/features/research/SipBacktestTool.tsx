import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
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
  Select,
  TableSkeleton,
  Tabs,
} from '@/components/ui';
import { ResearchToolShell } from './ResearchToolShell';
import { SchemePicker } from './SchemePicker';
import { POPULAR_RESEARCH_PRESETS, useSchemeDetailsBatch } from './useSchemeDetailsBatch';
import {
  calculateDetailedSipBacktest,
  downloadCsvFile,
  type SipFrequency,
} from '@/utils/researchMath';
import { generateShriNiveshPdf } from '@/utils/shriNiveshPdf';
import { formatCompactINR, formatINR, formatNav, formatPercent } from '@/utils/currency';
import { formatDisplayDate } from '@/utils/date';
import type { DirectoryScheme } from '@/types';

export function SipBacktestTool() {
  const [searchParams, setSearchParams] = useSearchParams();
  const schemeCode = searchParams.get('fund') ?? '122639';
  const [planFilter, setPlanFilter] = useState<'All' | 'Direct' | 'Regular'>('Direct');
  const [amount, setAmount] = useState(searchParams.get('amt') ?? '10000');
  const [frequency, setFrequency] = useState<SipFrequency>('monthly');
  const [stepUp, setStepUp] = useState('0');
  const [sipDay, setSipDay] = useState('5');
  const [startDate, setStartDate] = useState(searchParams.get('start') ?? '2020-01-01');
  const [endDate, setEndDate] = useState(searchParams.get('end') ?? '');
  const [showAllLedger, setShowAllLedger] = useState(false);

  const { details, isLoading } = useSchemeDetailsBatch([schemeCode]);
  const detail = details[0] ?? null;

  const effectiveEnd = endDate || detail?.latestDate || '';
  const parsedAmount = Math.max(500, Number.parseFloat(amount) || 10000);
  const parsedStepUp = Math.max(0, Math.min(100, Number.parseFloat(stepUp) || 0));
  const parsedDay = Math.min(28, Math.max(1, Number.parseInt(sipDay, 10) || 5));

  const result = useMemo(() => {
    if (!detail || !startDate || !effectiveEnd) return null;
    return calculateDetailedSipBacktest(
      detail.points,
      parsedAmount,
      startDate,
      effectiveEnd,
      parsedDay,
      frequency,
      parsedStepUp
    );
  }, [detail, parsedAmount, startDate, effectiveEnd, parsedDay, frequency, parsedStepUp]);

  const handleSelect = (s: DirectoryScheme) => {
    const next = new URLSearchParams(searchParams);
    next.set('fund', s.schemeCode);
    setSearchParams(next, { replace: true });
  };

  const handleExportLedger = () => {
    if (!detail || !result) return;
    downloadCsvFile(
      `shrinivesh-sip-backtest-${detail.scheme.schemeCode}.csv`,
      [
        'Installment',
        'Scheduled Date',
        'Actual NAV Date',
        'Amount (INR)',
        'NAV',
        'Units Bought',
        'Cumulative Units',
        'Total Invested (INR)',
        'Market Value (INR)',
      ],
      result.ledger.map((r) => [
        r.installment,
        r.scheduledDate,
        r.navDate,
        r.amount.toFixed(2),
        r.nav.toFixed(4),
        r.units.toFixed(4),
        r.cumulativeUnits.toFixed(4),
        r.cumulativeInvested.toFixed(2),
        r.marketValue.toFixed(2),
      ])
    );
  };

  const handleExportPdf = () => {
    if (!detail || !result) return;
    const recentRows = result.ledger.slice(-36);
    void generateShriNiveshPdf({
      fileName: `shrinivesh-sip-backtest-${detail.scheme.schemeCode}.pdf`,
      eyebrow: 'Research Tool · Historical Cash-Flow Simulation',
      reportTitle: 'SIP Backtest Report',
      reportSubtitle: detail.scheme.fullName,
      sections: [
        {
          type: 'summary',
          title: 'SIP Backtest Summary',
          items: [
            { label: 'Scheme', value: `${detail.scheme.fullName} (${detail.scheme.schemeCode})` },
            { label: 'Installments', value: String(result.ledger.length) },
            { label: 'Total Invested', value: formatINR(result.totalInvested) },
            { label: 'Current / Ending Value', value: formatINR(result.currentValue) },
            { label: 'Net Gain', value: formatINR(result.gain) },
            { label: 'Annualized XIRR', value: result.xirrPct !== null ? `${result.xirrPct.toFixed(2)}%` : 'N/A' },
          ],
        },
        {
          type: 'table',
          title: `Transaction Ledger (Latest ${recentRows.length} Installments)`,
          headers: ['#', 'NAV Date', 'Amount', 'NAV', 'Units', 'Total Invested', 'Market Value'],
          rows: recentRows.map((r) => [
            String(r.installment),
            r.navDate,
            formatINR(r.amount),
            r.nav.toFixed(4),
            r.units.toFixed(4),
            formatINR(r.cumulativeInvested),
            formatINR(r.marketValue),
          ]),
        },
      ],
      notes: ['Data source: Official AMFI NAVAll.txt + MFapi.in Historical Daily NAVs.'],
    });
  };

  const visibleLedger = result
    ? showAllLedger
      ? result.ledger
      : result.ledger.slice(-24)
    : [];

  return (
    <ResearchToolShell
      eyebrow="Research Tool · Historical Cash-Flow Simulation"
      title="SIP backtest"
      description="Simulate real recurring SIP installments using actual historical daily NAVs, with support for monthly, quarterly, or yearly frequency, optional annual step-up, and a downloadable transaction ledger."
      dataSourceLabel="Official AMFI NAVAll.txt + MFapi.in Historical Daily NAVs"
      headerActions={
        result ? (
          <>
            <Button variant="secondary" size="sm" onClick={handleExportLedger}>
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Export Ledger CSV</span>
            </Button>
            <Button variant="secondary" size="sm" onClick={handleExportPdf}>
              <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Download PDF</span>
            </Button>
          </>
        ) : null
      }
      methodologyPoints={[
        'Each installment purchases exact fractional units (Installment ÷ NAV) on the scheduled day of the month.',
        'Non-business-day policy: if the scheduled SIP date falls on a weekend or market holiday, the transaction snaps forward to the next available business-day NAV.',
        'Annualized XIRR is solved via bracketed bisection on Actual/365.25 day count across every dated outflow and the ending valuation inflow.',
      ]}
      assumptions={[
        'Excludes stamp duty (0.005%), exit loads, and capital gains taxes.',
        'Uses historical NAV series only — distinct from forward-looking assumed-rate SIP calculators.',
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
              onSelect={handleSelect}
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

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6 border-t border-border-warm pt-4">
          <Input
            label="SIP amount (₹)"
            type="number"
            min={500}
            step={500}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
          <Select
            label="Frequency"
            value={frequency}
            onChange={(e) => setFrequency(e.target.value as SipFrequency)}
            options={[
              { value: 'monthly', label: 'Monthly' },
              { value: 'quarterly', label: 'Quarterly' },
              { value: 'yearly', label: 'Yearly' },
            ]}
          />
          <Input
            label="Annual step-up (%)"
            type="number"
            min={0}
            max={100}
            step={5}
            value={stepUp}
            onChange={(e) => setStepUp(e.target.value)}
          />
          <Input
            label="SIP day (1–28)"
            type="number"
            min={1}
            max={28}
            value={sipDay}
            onChange={(e) => setSipDay(e.target.value)}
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
        <TableSkeleton rows={5} />
      ) : !result ? (
        <EmptyState
          title="Unable to run SIP backtest for selected dates"
          description="Ensure your start date is on or after scheme inception and strictly earlier than the end date."
        />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <FinancialMetricCard
              label="Total Invested"
              value={formatINR(result.totalInvested)}
              subtitle={`${result.installments} ${result.frequency} installments`}
            />
            <FinancialMetricCard
              label="Latest Valuation"
              value={formatINR(result.currentValue)}
              subtitle={`${result.totalUnits.toFixed(3)} units @ ${formatNav(result.valuationNav)}`}
            />
            <FinancialMetricCard
              label="Realized XIRR"
              value={result.xirrPct !== null ? formatPercent(result.xirrPct, { signed: true }) : 'N/A'}
              subtitle={`Absolute: ${formatPercent(result.absoluteReturnPct, { signed: true })}`}
              tone={result.gain >= 0 ? 'positive' : 'negative'}
            />
            <FinancialMetricCard
              label="Worst Dip vs Invested"
              value={
                result.worstDrawdownPct !== null
                  ? formatPercent(result.worstDrawdownPct, { signed: true })
                  : '—'
              }
              subtitle="Deepest unrealized shortfall"
              tone={(result.worstDrawdownPct ?? 0) < 0 ? 'negative' : 'default'}
            />
          </div>

          <ChartContainer
            title="Amount Invested vs Historical Portfolio Value"
            subtitle={`${formatDisplayDate(result.startDate)} to ${formatDisplayDate(result.endDate)}`}
            heightClass="h-72 sm:h-80"
            provenance={detail?.source || 'AMFI / MFapi.in'}
          >
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={result.series} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
                <CartesianGrid stroke="#e8e0d4" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="date"
                  tickFormatter={(v: string) =>
                    `${formatDisplayDate(v).split(' ')[1]} '${v.slice(2, 4)}`
                  }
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
                  labelFormatter={(l: unknown) =>
                    typeof l === 'string' ? formatDisplayDate(l) : String(l ?? '')
                  }
                  formatter={(v: unknown, name: unknown) => [
                    typeof v === 'number' ? formatINR(v) : String(v ?? ''),
                    String(name ?? ''),
                  ]}
                  contentStyle={{
                    backgroundColor: '#ffffff',
                    borderColor: '#e8e0d4',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Area
                  type="monotone"
                  dataKey="invested"
                  name="Total Invested"
                  stroke="#d99a55"
                  strokeWidth={2}
                  fill="#d99a55"
                  fillOpacity={0.12}
                  isAnimationActive={false}
                />
                <Area
                  type="monotone"
                  dataKey="value"
                  name="Actual NAV Value"
                  stroke="#193d35"
                  strokeWidth={2}
                  fill="#193d35"
                  fillOpacity={0.14}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </ChartContainer>

          {/* Transaction Ledger */}
          <div className="rounded-xl border border-border-warm bg-surface overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-warm px-4 py-4 sm:px-6">
              <div>
                <h2 className="text-base font-semibold text-ink">Installment History Ledger</h2>
                <p className="text-xs text-muted">
                  Showing {visibleLedger.length} of {result.ledger.length} actual transactions.
                </p>
              </div>
              {result.ledger.length > 24 ? (
                <Button variant="ghost" size="sm" onClick={() => setShowAllLedger((p) => !p)}>
                  {showAllLedger ? 'Show recent 24' : `Show all ${result.ledger.length}`}
                </Button>
              ) : null}
            </div>
            <div className="overflow-x-auto max-h-96 overflow-y-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 border-b border-border-warm bg-cream-subtle font-semibold text-muted-strong">
                  <tr>
                    <th className="px-4 py-2.5">#</th>
                    <th className="px-3 py-2.5 whitespace-nowrap">Scheduled → NAV Date</th>
                    <th className="px-3 py-2.5 text-right whitespace-nowrap">Amount</th>
                    <th className="px-3 py-2.5 text-right whitespace-nowrap">NAV</th>
                    <th className="px-3 py-2.5 text-right whitespace-nowrap">Units</th>
                    <th className="px-3 py-2.5 text-right whitespace-nowrap">Cum. Units</th>
                    <th className="px-4 py-2.5 text-right whitespace-nowrap">Market Value</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-warm">
                  {visibleLedger.map((row) => (
                    <tr key={row.installment} className="hover:bg-cream-subtle/60">
                      <td className="px-4 py-2 font-mono text-muted tabular-nums">
                        {row.installment}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap tabular-nums">
                        {row.scheduledDate === row.navDate ? (
                          formatDisplayDate(row.navDate)
                        ) : (
                          <span>
                            <span className="text-muted">{formatDisplayDate(row.scheduledDate)}</span>
                            {' → '}
                            <span className="font-medium text-ink">{formatDisplayDate(row.navDate)}</span>
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap">
                        {formatINR(row.amount)}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap">
                        {formatNav(row.nav)}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap">
                        {row.units.toFixed(3)}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap text-muted-strong">
                        {row.cumulativeUnits.toFixed(3)}
                      </td>
                      <td className="px-4 py-2 text-right font-medium text-ink tabular-nums whitespace-nowrap">
                        {formatINR(row.marketValue)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </ResearchToolShell>
  );
}
