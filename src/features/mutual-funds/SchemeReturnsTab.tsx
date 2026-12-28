import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ChartContainer } from '@/components/ui/ChartContainer';
import { FinancialMetricCard } from '@/components/ui/FinancialMetricCard';
import { Input } from '@/components/ui/Input';
import { Tabs } from '@/components/ui/Tabs';
import {
  calculateCalendarYearReturns,
  calculateHistoricalLumpsum,
  calculateHistoricalSip,
  calculateTrailingReturns,
  shiftIsoDate,
  type NavDataPoint,
} from '@/utils/mfReturns';
import { formatCompactINR, formatINR, formatNav, formatPercent } from '@/utils/currency';
import { formatDisplayDate } from '@/utils/date';
import { cn } from '@/utils/cn';

interface SchemeReturnsTabProps {
  points: NavDataPoint[];
  source: string;
}

type BacktestMode = 'sip' | 'lumpsum';

export function SchemeReturnsTab({ points, source }: SchemeReturnsTabProps) {
  const inceptionDate = points.length > 0 ? points[0].date : '';
  const latestDate = points.length > 0 ? points[points.length - 1].date : '';

  const defaultStart = useMemo(() => {
    if (!inceptionDate || !latestDate) return '';
    const threeYearsBack = shiftIsoDate(latestDate, { years: -3 });
    return threeYearsBack > inceptionDate ? threeYearsBack : inceptionDate;
  }, [inceptionDate, latestDate]);

  const [mode, setMode] = useState<BacktestMode>('sip');
  const [sipAmount, setSipAmount] = useState('10000');
  const [lumpsumAmount, setLumpsumAmount] = useState('100000');
  const [startDate, setStartDate] = useState(defaultStart);
  const [endDate, setEndDate] = useState(latestDate);
  const [sipDay, setSipDay] = useState('5');

  const trailingRows = useMemo(() => calculateTrailingReturns(points), [points]);
  const calendarYears = useMemo(() => calculateCalendarYearReturns(points, 10), [points]);

  const safeStartDate =
    startDate && startDate >= inceptionDate && startDate <= latestDate ? startDate : defaultStart;
  const safeEndDate =
    endDate && endDate <= latestDate && endDate > safeStartDate ? endDate : latestDate;

  const parsedSipAmount = Math.max(0, Number.parseFloat(sipAmount) || 0);
  const parsedLumpsumAmount = Math.max(0, Number.parseFloat(lumpsumAmount) || 0);
  const parsedSipDay = Math.min(28, Math.max(1, Number.parseInt(sipDay, 10) || 1));

  const sipResult = useMemo(() => {
    if (mode !== 'sip' || !safeStartDate || !safeEndDate || parsedSipAmount <= 0) return null;
    return calculateHistoricalSip(points, parsedSipAmount, safeStartDate, safeEndDate, parsedSipDay);
  }, [mode, points, parsedSipAmount, safeStartDate, safeEndDate, parsedSipDay]);

  const lumpsumResult = useMemo(() => {
    if (mode !== 'lumpsum' || !safeStartDate || !safeEndDate || parsedLumpsumAmount <= 0) {
      return null;
    }
    return calculateHistoricalLumpsum(points, parsedLumpsumAmount, safeStartDate, safeEndDate);
  }, [mode, points, parsedLumpsumAmount, safeStartDate, safeEndDate]);

  const lumpsumChartSeries = useMemo(() => {
    if (!lumpsumResult) return [];
    const subset = points.filter(
      (p) => p.date >= lumpsumResult.purchaseDate && p.date <= lumpsumResult.valuationDate
    );
    const step = Math.max(1, Math.floor(subset.length / 180));
    const sampled = subset.filter((_, idx) => idx % step === 0 || idx === subset.length - 1);
    return sampled.map((pt) => ({
      date: pt.date,
      invested: Math.round(lumpsumResult.investedAmount),
      value: Math.round(lumpsumResult.units * pt.nav),
    }));
  }, [lumpsumResult, points]);

  if (points.length < 2) {
    return (
      <div className="rounded-xl border border-border-warm bg-surface p-6 text-sm text-muted-strong">
        Insufficient historical NAV data is available to calculate trailing returns or historical backtests for this scheme.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Trailing Returns Table */}
      <div className="rounded-xl border border-border-warm bg-surface overflow-hidden">
        <div className="border-b border-border-warm px-4 py-4 sm:px-6">
          <h3 className="text-base font-semibold text-ink">Trailing Returns</h3>
          <p className="mt-0.5 text-xs text-muted">
            Point-to-point performance ending {formatDisplayDate(latestDate)}. Periods of 1 year and longer show annualized CAGR; shorter periods show absolute change.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="bg-cream-subtle text-xs font-semibold text-muted-strong border-b border-border-warm">
              <tr>
                <th className="px-4 py-2.5 sm:px-6">Period</th>
                <th className="px-4 py-2.5">Start Date</th>
                <th className="px-4 py-2.5 text-right">Start NAV</th>
                <th className="px-4 py-2.5 text-right">End NAV</th>
                <th className="px-4 py-2.5 text-right">Absolute</th>
                <th className="px-4 py-2.5 text-right sm:px-6">CAGR (p.a.)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-warm">
              {trailingRows.map((row) => (
                <tr key={row.period} className="hover:bg-cream-subtle/60">
                  <td className="px-4 py-2.5 font-medium text-ink sm:px-6 whitespace-nowrap">
                    {row.label}
                  </td>
                  <td className="px-4 py-2.5 text-xs text-muted tabular-nums whitespace-nowrap">
                    {row.startDate ? formatDisplayDate(row.startDate) : '—'}
                  </td>
                  <td className="px-4 py-2.5 text-right text-xs text-muted-strong tabular-nums whitespace-nowrap">
                    {row.startNav !== null ? formatNav(row.startNav) : '—'}
                  </td>
                  <td className="px-4 py-2.5 text-right text-xs text-muted-strong tabular-nums whitespace-nowrap">
                    {row.endNav !== null ? formatNav(row.endNav) : '—'}
                  </td>
                  <td
                    className={cn(
                      'px-4 py-2.5 text-right font-medium tabular-nums whitespace-nowrap',
                      row.absoluteReturnPct === null
                        ? 'text-muted'
                        : row.absoluteReturnPct >= 0
                          ? 'text-forest'
                          : 'text-[#9e3f3b]'
                    )}
                  >
                    {row.absoluteReturnPct !== null
                      ? formatPercent(row.absoluteReturnPct, { signed: true })
                      : 'N/A'}
                  </td>
                  <td
                    className={cn(
                      'px-4 py-2.5 text-right font-semibold tabular-nums whitespace-nowrap sm:px-6',
                      row.cagrPct === null
                        ? 'text-muted font-normal'
                        : row.cagrPct >= 0
                          ? 'text-forest'
                          : 'text-[#9e3f3b]'
                    )}
                  >
                    {row.cagrPct !== null ? formatPercent(row.cagrPct, { signed: true }) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Calendar Year Returns */}
      {calendarYears.length > 0 ? (
        <ChartContainer
          title="Calendar-Year Returns"
          subtitle="Annual absolute change from prior year-end NAV (partial for inception / current year-to-date)"
          heightClass="h-64 sm:h-72"
          provenance={`Computed directly from ascending daily NAV history (${source}).`}
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={calendarYears} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
              <CartesianGrid stroke="#e8e0d4" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="year"
                tick={{ fill: '#77766d', fontSize: 11 }}
                tickLine={false}
                axisLine={{ stroke: '#e8e0d4' }}
              />
              <YAxis
                tickFormatter={(val: number) => `${val.toFixed(0)}%`}
                tick={{ fill: '#77766d', fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                width={50}
              />
              <ReferenceLine y={0} stroke="#77766d" strokeWidth={1} />
              <Tooltip
                formatter={(value: unknown) => [
                  typeof value === 'number' ? formatPercent(value, { signed: true }) : String(value ?? ''),
                  'Return',
                ]}
                contentStyle={{
                  backgroundColor: '#ffffff',
                  borderColor: '#e8e0d4',
                  borderRadius: '8px',
                  fontSize: '12px',
                  color: '#26352e',
                }}
              />
              <Bar dataKey="returnPct" name="Calendar Return" radius={[4, 4, 0, 0]} isAnimationActive={false}>
                {calendarYears.map((entry) => (
                  <Cell
                    key={entry.year}
                    fill={entry.returnPct >= 0 ? '#193d35' : '#9e3f3b'}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartContainer>
      ) : null}

      {/* Historical NAV Backtest Simulator (SIP & Lumpsum) */}
      <div className="rounded-xl border border-border-warm bg-surface p-4 sm:p-6 space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h3 className="text-base font-semibold text-ink">
              Actual Historical NAV Backtest
            </h3>
            <p className="mt-1 text-xs text-muted max-w-2xl">
              Simulates real unit purchases using actual business-day NAVs from {formatDisplayDate(inceptionDate)} to {formatDisplayDate(latestDate)}. Distinct from forward-looking assumed-rate calculators.
            </p>
          </div>
          <Tabs
            variant="segmented"
            ariaLabel="Historical backtest mode"
            value={mode}
            onChange={setMode}
            options={[
              { value: 'sip', label: 'Historical SIP' },
              { value: 'lumpsum', label: 'Historical Lumpsum' },
            ]}
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {mode === 'sip' ? (
            <Input
              label="Monthly SIP amount (₹)"
              type="number"
              min={500}
              step={500}
              value={sipAmount}
              onChange={(event) => setSipAmount(event.target.value)}
            />
          ) : (
            <Input
              label="Lumpsum amount (₹)"
              type="number"
              min={1000}
              step={1000}
              value={lumpsumAmount}
              onChange={(event) => setLumpsumAmount(event.target.value)}
            />
          )}

          <Input
            label="Start date"
            type="date"
            min={inceptionDate}
            max={latestDate}
            value={safeStartDate}
            onChange={(event) => setStartDate(event.target.value)}
          />

          <Input
            label="Valuation end date"
            type="date"
            min={safeStartDate}
            max={latestDate}
            value={safeEndDate}
            onChange={(event) => setEndDate(event.target.value)}
          />

          {mode === 'sip' ? (
            <Input
              label="SIP day of month (1–28)"
              type="number"
              min={1}
              max={28}
              value={sipDay}
              onChange={(event) => setSipDay(event.target.value)}
            />
          ) : (
            <div className="flex items-end">
              <p className="w-full rounded-lg border border-border-warm bg-cream-subtle px-3 py-2 text-xs text-muted">
                Weekends and market holidays snap forward to the next available NAV date.
              </p>
            </div>
          )}
        </div>

        {mode === 'sip' && sipResult ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <FinancialMetricCard
                label="Total Invested"
                value={formatINR(sipResult.totalInvested)}
                subtitle={`${sipResult.installments} monthly installments`}
              />
              <FinancialMetricCard
                label="Actual Value"
                value={formatINR(sipResult.currentValue)}
                subtitle={`As of ${formatDisplayDate(sipResult.endDate)}`}
              />
              <FinancialMetricCard
                label="Net Gain / Loss"
                value={formatINR(sipResult.gain)}
                subtitle={`${formatPercent(sipResult.absoluteReturnPct, { signed: true })} absolute`}
                tone={sipResult.gain >= 0 ? 'positive' : 'negative'}
              />
              <FinancialMetricCard
                label="Realized XIRR"
                value={
                  sipResult.xirrPct !== null
                    ? formatPercent(sipResult.xirrPct, { signed: true })
                    : 'N/A'
                }
                subtitle={`${sipResult.totalUnits.toFixed(3)} units accumulated`}
                tone={
                  sipResult.xirrPct === null
                    ? 'default'
                    : sipResult.xirrPct >= 0
                      ? 'positive'
                      : 'negative'
                }
              />
            </div>

            <div className="h-64 w-full min-w-0 sm:h-72">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={sipResult.series}
                  margin={{ top: 8, right: 12, left: 0, bottom: 4 }}
                >
                  <CartesianGrid stroke="#e8e0d4" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="date"
                    tickFormatter={(val: string) =>
                      formatDisplayDate(val).replace(/^\d+\s+/, '')
                    }
                    tick={{ fill: '#77766d', fontSize: 11 }}
                    tickLine={false}
                    axisLine={{ stroke: '#e8e0d4' }}
                    minTickGap={42}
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
                  <Area
                    type="monotone"
                    dataKey="invested"
                    name="Amount Invested"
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
                    fillOpacity={0.12}
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        ) : mode === 'lumpsum' && lumpsumResult ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <FinancialMetricCard
                label="Amount Invested"
                value={formatINR(lumpsumResult.investedAmount)}
                subtitle={`Purchased ${formatDisplayDate(lumpsumResult.purchaseDate)} @ ${formatNav(lumpsumResult.purchaseNav)}`}
              />
              <FinancialMetricCard
                label="Actual Value"
                value={formatINR(lumpsumResult.currentValue)}
                subtitle={`Valued ${formatDisplayDate(lumpsumResult.valuationDate)} @ ${formatNav(lumpsumResult.valuationNav)}`}
              />
              <FinancialMetricCard
                label="Net Gain / Loss"
                value={formatINR(lumpsumResult.gain)}
                subtitle={`${formatPercent(lumpsumResult.absoluteReturnPct, { signed: true })} absolute`}
                tone={lumpsumResult.gain >= 0 ? 'positive' : 'negative'}
              />
              <FinancialMetricCard
                label="Realized CAGR"
                value={
                  lumpsumResult.cagrPct !== null
                    ? formatPercent(lumpsumResult.cagrPct, { signed: true })
                    : 'N/A'
                }
                subtitle={`${lumpsumResult.units.toFixed(3)} units · ${lumpsumResult.daysHeld} days`}
                tone={
                  lumpsumResult.cagrPct === null
                    ? 'default'
                    : lumpsumResult.cagrPct >= 0
                      ? 'positive'
                      : 'negative'
                }
              />
            </div>

            {lumpsumChartSeries.length > 1 ? (
              <div className="h-64 w-full min-w-0 sm:h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={lumpsumChartSeries}
                    margin={{ top: 8, right: 12, left: 0, bottom: 4 }}
                  >
                    <CartesianGrid stroke="#e8e0d4" strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="date"
                      tickFormatter={(val: string) =>
                        formatDisplayDate(val).replace(/^\d+\s+/, '')
                      }
                      tick={{ fill: '#77766d', fontSize: 11 }}
                      tickLine={false}
                      axisLine={{ stroke: '#e8e0d4' }}
                      minTickGap={42}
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
                    <Area
                      type="monotone"
                      dataKey="invested"
                      name="Amount Invested"
                      stroke="#d99a55"
                      strokeWidth={2}
                      fill="#d99a55"
                      fillOpacity={0.1}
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
              </div>
            ) : null}
          </div>
        ) : (
          <p className="rounded-lg border border-dashed border-border-warm bg-cream-subtle px-4 py-5 text-center text-xs text-muted">
            Select a valid positive amount and a date range within {formatDisplayDate(inceptionDate)} – {formatDisplayDate(latestDate)}.
          </p>
        )}

        <p className="border-t border-border-warm pt-3 text-[11px] leading-relaxed text-muted">
          Past performance does not guarantee future returns. Backtest figures exclude exit loads, stamp duty (0.005%), and capital gains taxes, and simulate unit allotment using exact historical daily NAVs.
        </p>
      </div>
    </div>
  );
}
