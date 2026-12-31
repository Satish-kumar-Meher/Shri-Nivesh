import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ShieldAlert } from 'lucide-react';
import { ChartContainer, FinancialMetricCard } from '@/components/ui';
import { CalculatorShell } from './CalculatorShell';
import { SliderInput } from './SliderInput';
import { calculateLifeCoverNeed } from '@/utils/financialCalculators';
import { downloadCsvFile } from '@/utils/researchMath';
import { formatCompactINR, formatINR } from '@/utils/currency';

const DEFAULTS = {
  annualIncome: 1500000,
  yearsIncomeReplacement: 15,
  annualHouseholdExpenses: 800000,
  outstandingLoans: 3500000,
  dependantsRequirement: 1500000,
  futureGoals: 4000000,
  existingLifeCover: 5000000,
  existingFinancialAssets: 2000000,
};

export function LifeCoverCalculator() {
  const [annualIncome, setAnnualIncome] = useState(DEFAULTS.annualIncome);
  const [yearsIncomeReplacement, setYearsIncomeReplacement] = useState(DEFAULTS.yearsIncomeReplacement);
  const [annualHouseholdExpenses, setAnnualHouseholdExpenses] = useState(DEFAULTS.annualHouseholdExpenses);
  const [outstandingLoans, setOutstandingLoans] = useState(DEFAULTS.outstandingLoans);
  const [dependantsRequirement, setDependantsRequirement] = useState(DEFAULTS.dependantsRequirement);
  const [futureGoals, setFutureGoals] = useState(DEFAULTS.futureGoals);
  const [existingLifeCover, setExistingLifeCover] = useState(DEFAULTS.existingLifeCover);
  const [existingFinancialAssets, setExistingFinancialAssets] = useState(DEFAULTS.existingFinancialAssets);

  const result = useMemo(
    () =>
      calculateLifeCoverNeed({
        annualIncome,
        yearsIncomeReplacement,
        annualHouseholdExpenses,
        outstandingLoans,
        dependantsRequirement,
        futureGoals,
        existingLifeCover,
        existingFinancialAssets,
      }),
    [
      annualIncome,
      yearsIncomeReplacement,
      annualHouseholdExpenses,
      outstandingLoans,
      dependantsRequirement,
      futureGoals,
      existingLifeCover,
      existingFinancialAssets,
    ]
  );

  const reset = () => {
    setAnnualIncome(DEFAULTS.annualIncome);
    setYearsIncomeReplacement(DEFAULTS.yearsIncomeReplacement);
    setAnnualHouseholdExpenses(DEFAULTS.annualHouseholdExpenses);
    setOutstandingLoans(DEFAULTS.outstandingLoans);
    setDependantsRequirement(DEFAULTS.dependantsRequirement);
    setFutureGoals(DEFAULTS.futureGoals);
    setExistingLifeCover(DEFAULTS.existingLifeCover);
    setExistingFinancialAssets(DEFAULTS.existingFinancialAssets);
  };

  const usesIncomeBasis = result.incomeReplacementNeed >= result.householdExpensesNeed;
  const isCovered = result.coverageGap <= 0;

  const breakdownChartData = result.breakdown.map((row) => ({
    label: row.label,
    amount: Math.abs(row.amount),
    kind: row.kind === 'need' ? 'Protection Need' : 'Existing Offset',
    color: row.kind === 'need' ? '#193d35' : '#d99a55',
  }));

  const summaryChartData = [
    { name: 'Total Need', amount: result.totalRequiredProtection, color: '#193d35' },
    { name: 'Existing', amount: result.existingProtection, color: '#4c7a6f' },
    {
      name: isCovered ? 'Surplus' : 'Net Gap',
      amount: Math.abs(result.coverageGap),
      color: isCovered ? '#2f6a56' : '#d99a55',
    },
  ];

  const handleDownloadCsv = () => {
    downloadCsvFile(
      'shrinivesh-life-cover-estimate.csv',
      ['Component', 'Category', 'Amount (INR)'],
      [
        ...result.breakdown.map((row) => [
          row.label,
          row.kind === 'need' ? 'Need' : 'Offset',
          row.amount.toFixed(0),
        ]),
        ['Total Required Protection', 'Summary', result.totalRequiredProtection.toFixed(0)],
        ['Existing Protection & Assets', 'Summary', result.existingProtection.toFixed(0)],
        ['Net Coverage Gap (positive = shortfall)', 'Summary', result.coverageGap.toFixed(0)],
      ]
    );
  };

  return (
    <CalculatorShell
      eyebrow="Protection Calculator · Needs-Based Estimate"
      title="Life Insurance Cover Calculator"
      description="Estimate family protection requirements across income replacement or living expenses, outstanding debt, dependants' needs, and future goals minus existing cover and financial assets."
      onReset={reset}
      onDownloadCsv={handleDownloadCsv}
      pdfFileName="shrinivesh-life-cover-estimate.pdf"
      getPdfSections={() => [
        {
          type: 'summary',
          title: 'User Inputs',
          items: [
            { label: 'Annual Income', value: formatINR(annualIncome) },
            { label: 'Income Replacement Years', value: `${yearsIncomeReplacement} yrs` },
            { label: 'Annual Household Expenses', value: formatINR(annualHouseholdExpenses) },
            { label: 'Outstanding Loans', value: formatINR(outstandingLoans) },
            { label: 'Dependants Support', value: formatINR(dependantsRequirement) },
            { label: 'Future Goals', value: formatINR(futureGoals) },
            { label: 'Existing Life Cover', value: formatINR(existingLifeCover) },
            { label: 'Existing Financial Assets', value: formatINR(existingFinancialAssets) },
          ],
        },
        {
          type: 'summary',
          title: 'Protection Summary',
          items: [
            { label: 'Total Required Protection', value: formatINR(result.totalRequiredProtection) },
            { label: 'Existing Protection & Assets', value: formatINR(result.existingProtection) },
            {
              label: isCovered ? 'Coverage Surplus' : 'Net Coverage Gap',
              value: formatINR(Math.abs(result.coverageGap)),
            },
          ],
        },
        {
          type: 'table',
          title: 'Needs & Offsets Breakdown',
          headers: ['Component', 'Category', 'Amount (INR)'],
          rows: result.breakdown.map((row) => [
            row.label,
            row.kind === 'need' ? 'Need' : 'Offset',
            formatINR(row.amount),
          ]),
        },
      ]}
      formulas={[
        'Base support need = max(Annual Income × Years, Annual Household Expenses × Years) to prevent double-counting living expenses from the same income stream.',
        'Total Required Protection = Base support need + Outstanding Loans + Dependants’ Support + Future Goals.',
        'Existing Protection = Existing Life Cover + Existing Liquid/Financial Assets.',
        'Net Coverage Gap = Total Required Protection − Existing Protection.',
      ]}
      assumptions={[
        'Educational needs-based estimate only; does not apply inflation discounting, tax offsets, or mortality underwriting.',
        'Assumes existing financial assets are freely available to support dependants without forced liquidation penalties.',
        'Does not replace a formal financial review or personalised insurance recommendation.',
      ]}
    >
      <div
        role="note"
        className="flex items-start gap-3 rounded-xl border border-gold/50 bg-cream-subtle px-4 py-3 text-xs leading-relaxed text-muted-strong"
      >
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-gold-deep" aria-hidden="true" />
        <p>
          <strong className="text-ink">Educational estimate only — not a personalised insurance recommendation.</strong>{' '}
          Actual term or life cover suitability depends on age, health, policy exclusions, riders, taxation, and family cash-flow obligations.
        </p>
      </div>

      {/* Inputs */}
      <div className="rounded-xl border border-border-warm bg-surface p-5 space-y-5">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <SliderInput
            label="Annual income (after tax)"
            value={annualIncome}
            min={100000}
            max={20000000}
            step={50000}
            unit="currency"
            onChange={setAnnualIncome}
          />
          <SliderInput
            label="Years of income / expense replacement"
            value={yearsIncomeReplacement}
            min={5}
            max={35}
            step={1}
            unit="years"
            onChange={setYearsIncomeReplacement}
          />
          <SliderInput
            label="Annual household living expenses"
            value={annualHouseholdExpenses}
            min={100000}
            max={10000000}
            step={25000}
            unit="currency"
            onChange={setAnnualHouseholdExpenses}
            helper={
              usesIncomeBasis
                ? 'Model currently uses income replacement (higher than expenses).'
                : 'Model currently uses household expenses (higher than income).'
            }
          />
          <SliderInput
            label="Outstanding loans & liabilities"
            value={outstandingLoans}
            min={0}
            max={50000000}
            step={100000}
            unit="currency"
            onChange={setOutstandingLoans}
          />
          <SliderInput
            label="Dependants' dedicated requirements"
            value={dependantsRequirement}
            min={0}
            max={20000000}
            step={100000}
            unit="currency"
            onChange={setDependantsRequirement}
          />
          <SliderInput
            label="Future life goals (education, etc.)"
            value={futureGoals}
            min={0}
            max={50000000}
            step={100000}
            unit="currency"
            onChange={setFutureGoals}
          />
          <SliderInput
            label="Existing life insurance cover"
            value={existingLifeCover}
            min={0}
            max={50000000}
            step={100000}
            unit="currency"
            onChange={setExistingLifeCover}
          />
          <SliderInput
            label="Existing financial assets"
            value={existingFinancialAssets}
            min={0}
            max={50000000}
            step={100000}
            unit="currency"
            onChange={setExistingFinancialAssets}
          />
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <FinancialMetricCard
          label="Total Required Protection"
          value={formatINR(result.totalRequiredProtection)}
          subtitle={usesIncomeBasis ? 'Income-replacement basis' : 'Household-expense basis'}
        />
        <FinancialMetricCard
          label="Existing Cover & Assets"
          value={formatINR(result.existingProtection)}
          subtitle={`Cover: ${formatCompactINR(existingLifeCover)}`}
        />
        <FinancialMetricCard
          label={isCovered ? 'Surplus Protection Cushion' : 'Estimated Coverage Gap'}
          value={formatINR(Math.abs(result.coverageGap))}
          subtitle={isCovered ? 'Existing resources exceed estimate' : 'Additional cover indicated'}
          tone={isCovered ? 'positive' : 'negative'}
        />
        <FinancialMetricCard
          label="Base Support Pool"
          value={formatINR(Math.max(result.incomeReplacementNeed, result.householdExpensesNeed))}
          subtitle={`Over ${yearsIncomeReplacement} years (no double-count)`}
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <ChartContainer
          className="lg:col-span-7"
          title="Needs vs Existing Offsets"
          subtitle="Component-level magnitudes included in the estimate"
          heightClass="h-72"
          provenance="Needs-based educational model using max(income, expenses) for base support."
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={breakdownChartData}
              layout="vertical"
              margin={{ top: 4, right: 18, left: 8, bottom: 4 }}
            >
              <CartesianGrid stroke="#e8e0d4" strokeDasharray="3 3" horizontal={false} />
              <XAxis
                type="number"
                tickFormatter={(v: number) => formatCompactINR(v)}
                tick={{ fill: '#77766d', fontSize: 11 }}
                axisLine={{ stroke: '#e8e0d4' }}
                tickLine={false}
              />
              <YAxis
                type="category"
                dataKey="label"
                width={175}
                tick={{ fill: '#26352e', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                formatter={(v: unknown, _name: unknown, item: { payload?: { kind?: string } }) => [
                  formatINR(Number(v)),
                  item.payload?.kind ?? 'Amount',
                ]}
                contentStyle={{ backgroundColor: '#ffffff', borderColor: '#e8e0d4', borderRadius: '8px', fontSize: '12px' }}
              />
              <Bar dataKey="amount" radius={[0, 4, 4, 0]} isAnimationActive={false}>
                {breakdownChartData.map((entry) => (
                  <Cell key={entry.label} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartContainer>

        <ChartContainer
          className="lg:col-span-5"
          title="Protection Summary"
          subtitle="Total required protection compared with current resources"
          heightClass="h-72"
          provenance="Positive gap = additional cover indicated."
        >
          <div className="flex h-full flex-col justify-between gap-2">
            <div className="h-56 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={summaryChartData} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
                  <CartesianGrid stroke="#e8e0d4" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="name"
                    interval={0}
                    tick={{ fill: '#26352e', fontSize: 11 }}
                    axisLine={{ stroke: '#e8e0d4' }}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={(v: number) => formatCompactINR(v)}
                    tick={{ fill: '#77766d', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={66}
                  />
                  <Tooltip
                    formatter={(v: unknown) => [formatINR(Number(v)), 'Amount']}
                    contentStyle={{ backgroundColor: '#ffffff', borderColor: '#e8e0d4', borderRadius: '8px', fontSize: '12px' }}
                  />
                  <Bar dataKey="amount" radius={[4, 4, 0, 0]} isAnimationActive={false}>
                    {summaryChartData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] text-muted-strong">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#193d35]" aria-hidden="true" />
                Required Need
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#4c7a6f]" aria-hidden="true" />
                Existing Offset
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="h-2.5 w-2.5 rounded-xs"
                  style={{ backgroundColor: isCovered ? '#2f6a56' : '#d99a55' }}
                  aria-hidden="true"
                />
                {isCovered ? 'Surplus' : 'Net Gap'}
              </span>
            </div>
          </div>
        </ChartContainer>
      </div>

      {/* Itemized Ledger */}
      <div className="rounded-xl border border-border-warm bg-surface overflow-hidden">
        <div className="border-b border-border-warm px-5 py-3.5">
          <h2 className="text-sm font-semibold text-ink">Itemised protection breakdown</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="border-b border-border-warm bg-cream-subtle font-semibold text-muted-strong">
              <tr>
                <th className="px-5 py-2.5">Component</th>
                <th className="px-3 py-2.5">Type</th>
                <th className="px-5 py-2.5 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-warm">
              {result.breakdown.map((row) => (
                <tr key={row.label}>
                  <td className="px-5 py-2.5 font-medium text-ink">{row.label}</td>
                  <td className="px-3 py-2.5 text-muted-strong">
                    {row.kind === 'need' ? 'Protection need' : 'Offset deduction'}
                  </td>
                  <td
                    className={`px-5 py-2.5 text-right font-semibold tabular-nums ${
                      row.kind === 'offset' ? 'text-gold-deep' : 'text-ink'
                    }`}
                  >
                    {row.kind === 'offset' ? `− ${formatINR(Math.abs(row.amount))}` : formatINR(row.amount)}
                  </td>
                </tr>
              ))}
              <tr className="bg-cream-subtle font-semibold">
                <td className="px-5 py-2.5 text-ink" colSpan={2}>
                  {isCovered ? 'Estimated surplus protection cushion' : 'Estimated net additional life cover needed'}
                </td>
                <td className={`px-5 py-2.5 text-right tabular-nums ${isCovered ? 'text-forest' : 'text-gold-deep'}`}>
                  {formatINR(Math.abs(result.coverageGap))}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </CalculatorShell>
  );
}
