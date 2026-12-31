import { useMemo, useState } from 'react';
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
import { Download, FileDown, X } from 'lucide-react';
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
import { calculateMultiFundSwpBacktest, downloadCsvFile } from '@/utils/researchMath';
import { generateShriNiveshPdf } from '@/utils/shriNiveshPdf';
import { formatCompactINR, formatINR, formatPercent } from '@/utils/currency';
import { formatDisplayDate } from '@/utils/date';
import type { DirectoryScheme } from '@/types';

interface SwpAllocation {
  schemeCode: string;
  weightPct: number;
}

export function SwpBacktestTool() {
  const [allocations, setAllocations] = useState<SwpAllocation[]>([
    { schemeCode: '122639', weightPct: 60 },
    { schemeCode: '120716', weightPct: 40 },
  ]);
  const [planFilter, setPlanFilter] = useState<'All' | 'Direct' | 'Regular'>('Direct');
  const [corpus, setCorpus] = useState('5000000');
  const [monthlyWithdrawal, setMonthlyWithdrawal] = useState('30000');
  const [escalationPct, setEscalationPct] = useState('0');
  const [withdrawalDay, setWithdrawalDay] = useState('5');
  const [startDate, setStartDate] = useState('2020-01-01');
  const [endDate, setEndDate] = useState('');
  const [showAllLedger, setShowAllLedger] = useState(false);

  const selectedCodes = allocations.map((a) => a.schemeCode);
  const { details, isLoading } = useSchemeDetailsBatch(selectedCodes);

  const totalWeight = allocations.reduce((sum, a) => sum + (Number.isFinite(a.weightPct) ? a.weightPct : 0), 0);

  const handleAddScheme = (s: DirectoryScheme) => {
    if (allocations.some((a) => a.schemeCode === s.schemeCode) || allocations.length >= 4) return;
    setAllocations([...allocations, { schemeCode: s.schemeCode, weightPct: 25 }]);
  };

  const handleRemove = (code: string) => {
    setAllocations(allocations.filter((a) => a.schemeCode !== code));
  };

  const handleWeightChange = (code: string, raw: string) => {
    const val = Math.max(0, Number.parseFloat(raw) || 0);
    setAllocations(
      allocations.map((a) => (a.schemeCode === code ? { ...a, weightPct: val } : a))
    );
  };

  const result = useMemo(() => {
    const funds = allocations
      .map((a) => {
        const d = details.find((item) => item.scheme.schemeCode === a.schemeCode);
        if (!d) return null;
        return {
          schemeCode: a.schemeCode,
          label: d.scheme.fullName,
          weightPct: a.weightPct,
          points: d.points,
        };
      })
      .filter((f): f is NonNullable<typeof f> => f !== null);

    return calculateMultiFundSwpBacktest(
      funds,
      Math.max(1000, Number.parseFloat(corpus) || 0),
      Math.max(100, Number.parseFloat(monthlyWithdrawal) || 0),
      startDate,
      endDate || undefined,
      Math.min(28, Math.max(1, Number.parseInt(withdrawalDay, 10) || 5)),
      Math.max(0, Math.min(50, Number.parseFloat(escalationPct) || 0))
    );
  }, [allocations, details, corpus, monthlyWithdrawal, startDate, endDate, withdrawalDay, escalationPct]);

  const handleExportCsv = () => {
    if (!result) return;
    downloadCsvFile(
      'shrinivesh-swp-backtest.csv',
      [
        'Month #',
        'Scheduled Date',
        'NAV Date',
        'Requested (INR)',
        'Actual Withdrawn (INR)',
        'Shortfall (INR)',
        'Portfolio Value After (INR)',
        'Remaining Units',
      ],
      result.ledger.map((r) => [
        r.monthNumber,
        r.scheduledDate,
        r.navDate,
        r.requestedWithdrawal.toFixed(2),
        r.actualWithdrawal.toFixed(2),
        r.shortfall.toFixed(2),
        r.portfolioValueAfter.toFixed(2),
        r.remainingUnitsSummary,
      ])
    );
  };

  const handleExportPdf = () => {
    if (!result) return;
    const recentRows = result.ledger.slice(-36);
    void generateShriNiveshPdf({
      fileName: 'shrinivesh-swp-backtest.pdf',
      eyebrow: 'Research Tool · Withdrawal Stress Test',
      reportTitle: 'SWP Backtest Report',
      reportSubtitle: `Initial Corpus: ${formatINR(Number(corpus) || 0)} · ${result.ledger.length} months`,
      sections: [
        {
          type: 'summary',
          title: 'SWP Backtest Summary',
          items: [
            { label: 'Initial Corpus', value: formatINR(result.initialCorpus) },
            { label: 'Total Withdrawn', value: formatINR(result.totalWithdrawn) },
            { label: 'Ending Portfolio Value', value: formatINR(result.endingValue) },
            { label: 'Total Shortfall', value: formatINR(result.totalShortfall) },
          ],
        },
        {
          type: 'table',
          title: `Withdrawal Ledger (Latest ${recentRows.length} Months)`,
          headers: ['Month #', 'NAV Date', 'Requested', 'Actual Withdrawn', 'Shortfall', 'Ending Value'],
          rows: recentRows.map((r) => [
            String(r.monthNumber),
            r.navDate,
            formatINR(r.requestedWithdrawal),
            formatINR(r.actualWithdrawal),
            formatINR(r.shortfall),
            formatINR(r.portfolioValueAfter),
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
      eyebrow="Research Tool · Withdrawal Stress Test"
      title="SWP backtest"
      description="Stress-test regular monthly withdrawals from a single fund or a weighted basket of up to four funds against actual historical NAVs, with non-negative unit floor protection and depletion tracking."
      dataSourceLabel="Official AMFI NAVAll.txt + MFapi.in Historical Daily NAVs"
      headerActions={
        result ? (
          <>
            <Button variant="secondary" size="sm" onClick={handleExportCsv}>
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
        'Initial corpus is allocated across your basket according to normalized weights (% entered are scaled to sum to 100%).',
        'Each month starting one month after purchase, units are redeemed proportionally across surviving holdings at actual business-day snapped NAVs.',
        'If remaining basket value falls below the requested withdrawal, the tool redeems only available units (non-negative floor), records the exact shortfall, and marks corpus depleted.',
      ]}
      assumptions={[
        'Excludes exit loads, STCG/LTCG taxes, and periodic portfolio rebalancing.',
        'Annual withdrawal escalation raises monthly withdrawals by the entered % once every 12 installments.',
      ]}
    >
      <div className="rounded-xl border border-border-warm bg-surface p-4 sm:p-5 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex-1 min-w-0">
            <SchemePicker
              label="Add a fund to withdrawal basket (up to 4)"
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
            ariaLabel="Plan filter"
            value={planFilter}
            onChange={setPlanFilter}
            className="self-start shrink-0 sm:mt-6"
            options={[
              { value: 'Direct', label: 'Direct' },
              { value: 'Regular', label: 'Regular' },
            ]}
          />
        </div>

        {/* Basket Weight Allocation */}
        {allocations.length > 0 ? (
          <div className="space-y-2 border-t border-border-warm pt-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-ink">Basket allocation weights</span>
              <span className="text-muted tabular-nums">
                Total: {totalWeight.toFixed(0)}%{' '}
                {Math.abs(totalWeight - 100) > 0.1 && totalWeight > 0
                  ? '(auto-normalized to 100%)'
                  : ''}
              </span>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {allocations.map((alloc) => {
                const d = details.find((item) => item.scheme.schemeCode === alloc.schemeCode);
                return (
                  <div
                    key={alloc.schemeCode}
                    className="flex items-center gap-2 rounded-lg border border-border-warm bg-cream-subtle px-3 py-2"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-medium text-ink">
                        {d ? d.scheme.fullName : `AMFI #${alloc.schemeCode}`}
                      </p>
                      <p className="text-[10px] text-muted">
                        Normalized: {totalWeight > 0 ? ((alloc.weightPct / totalWeight) * 100).toFixed(1) : '0'}%
                      </p>
                    </div>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      aria-label={`Weight % for ${alloc.schemeCode}`}
                      value={alloc.weightPct}
                      onChange={(e) => handleWeightChange(alloc.schemeCode, e.target.value)}
                      className="h-8 w-16 rounded border border-border-warm bg-surface px-2 text-right text-xs tabular-nums text-ink"
                    />
                    <span className="text-xs text-muted">%</span>
                    <button
                      type="button"
                      onClick={() => handleRemove(alloc.schemeCode)}
                      aria-label={`Remove ${alloc.schemeCode}`}
                      className="rounded p-1 text-muted hover:bg-cream hover:text-ink"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6 border-t border-border-warm pt-4">
          <Input
            label="Initial corpus (₹)"
            type="number"
            min={10000}
            step={100000}
            value={corpus}
            onChange={(e) => setCorpus(e.target.value)}
          />
          <Input
            label="Monthly withdrawal (₹)"
            type="number"
            min={500}
            step={1000}
            value={monthlyWithdrawal}
            onChange={(e) => setMonthlyWithdrawal(e.target.value)}
          />
          <Input
            label="Annual increase (%)"
            type="number"
            min={0}
            max={50}
            step={1}
            value={escalationPct}
            onChange={(e) => setEscalationPct(e.target.value)}
          />
          <Input
            label="Withdrawal day (1–28)"
            type="number"
            min={1}
            max={28}
            value={withdrawalDay}
            onChange={(e) => setWithdrawalDay(e.target.value)}
          />
          <Input
            label="Start date"
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
          <Input
            label="End date (optional)"
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
          />
        </div>
      </div>

      {isLoading ? (
        <TableSkeleton rows={5} />
      ) : !result ? (
        <EmptyState
          title="Add schemes and check your date range"
          description="Select 1 to 4 funds with non-zero weights and a start date on or after every fund’s inception."
        />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <FinancialMetricCard
              label="Total Withdrawn"
              value={formatINR(result.totalWithdrawn)}
              subtitle={`${result.withdrawalsCompleted} monthly payouts`}
            />
            <FinancialMetricCard
              label="Ending Corpus"
              value={formatINR(result.endingValue)}
              subtitle={`As of ${formatDisplayDate(result.endDate)}`}
              tone={result.isDepleted ? 'negative' : 'positive'}
            />
            <FinancialMetricCard
              label="Corpus Status"
              value={result.isDepleted ? 'Depleted' : 'Survived'}
              subtitle={
                result.depletedDate
                  ? `Exhausted ${formatDisplayDate(result.depletedDate)}`
                  : `Shortfall: ${formatINR(result.totalShortfall)}`
              }
              tone={result.isDepleted ? 'negative' : 'positive'}
            />
            <FinancialMetricCard
              label="Realized XIRR"
              value={result.xirrPct !== null ? formatPercent(result.xirrPct, { signed: true }) : 'N/A'}
              subtitle={`Started ${formatDisplayDate(result.startDate)}`}
            />
          </div>

          <ChartContainer
            title="Remaining Portfolio Value vs Cumulative Withdrawals"
            subtitle={`${formatDisplayDate(result.startDate)} to ${formatDisplayDate(result.endDate)}`}
            heightClass="h-72 sm:h-80"
            provenance="Simulated on actual historical daily NAVs with non-negative unit floor."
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
                  dataKey="corpus"
                  name="Remaining Corpus"
                  stroke="#193d35"
                  strokeWidth={2}
                  fill="#193d35"
                  fillOpacity={0.14}
                  isAnimationActive={false}
                />
                <Area
                  type="monotone"
                  dataKey="cumulativeWithdrawn"
                  name="Cumulative Withdrawn"
                  stroke="#d99a55"
                  strokeWidth={2}
                  fill="#d99a55"
                  fillOpacity={0.12}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </ChartContainer>

          <div className="rounded-xl border border-border-warm bg-surface overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-warm px-4 py-4 sm:px-6">
              <div>
                <h2 className="text-base font-semibold text-ink">Monthly Withdrawal Ledger</h2>
                <p className="text-xs text-muted">
                  Showing {visibleLedger.length} of {result.ledger.length} withdrawal months.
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
                    <th className="px-4 py-2.5">Mo.</th>
                    <th className="px-3 py-2.5 whitespace-nowrap">NAV Date</th>
                    <th className="px-3 py-2.5 text-right whitespace-nowrap">Requested</th>
                    <th className="px-3 py-2.5 text-right whitespace-nowrap">Actual Paid</th>
                    <th className="px-3 py-2.5 text-right whitespace-nowrap">Shortfall</th>
                    <th className="px-3 py-2.5 text-right whitespace-nowrap">Value After</th>
                    <th className="px-4 py-2.5 text-right whitespace-nowrap">Remaining Units</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-warm">
                  {visibleLedger.map((r) => (
                    <tr key={r.monthNumber} className="hover:bg-cream-subtle/60">
                      <td className="px-4 py-2 font-mono text-muted tabular-nums">{r.monthNumber}</td>
                      <td className="px-3 py-2 whitespace-nowrap tabular-nums">
                        {formatDisplayDate(r.navDate)}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap">
                        {formatINR(r.requestedWithdrawal)}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap font-medium text-ink">
                        {formatINR(r.actualWithdrawal)}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap text-[#9e3f3b]">
                        {r.shortfall > 0.01 ? formatINR(r.shortfall) : '—'}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap font-medium text-forest">
                        {formatINR(r.portfolioValueAfter)}
                      </td>
                      <td className="px-4 py-2 text-right font-mono text-[11px] text-muted tabular-nums whitespace-nowrap">
                        {r.remainingUnitsSummary}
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
