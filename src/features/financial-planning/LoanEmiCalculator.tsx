import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ChartContainer, FinancialMetricCard, Select } from '@/components/ui';
import { CalculatorShell } from './CalculatorShell';
import { SliderInput } from './SliderInput';
import { calculateLoanEmi, type PaymentFrequency } from '@/utils/financialCalculators';
import { downloadCsvFile } from '@/utils/researchMath';
import { formatCompactINR, formatINR } from '@/utils/currency';

export function LoanEmiCalculator() {
  const [principal, setPrincipal] = useState(5000000);
  const [ratePct, setRatePct] = useState(8.5);
  const [tenureYears, setTenureYears] = useState(20);
  const [frequency, setFrequency] = useState<PaymentFrequency>('monthly');

  const result = useMemo(
    () =>
      calculateLoanEmi({
        principal,
        annualInterestRatePct: ratePct,
        tenureYears,
        frequency,
      }),
    [principal, ratePct, tenureYears, frequency]
  );

  const reset = () => {
    setPrincipal(5000000);
    setRatePct(8.5);
    setTenureYears(20);
    setFrequency('monthly');
  };

  const pieData = [
    { name: 'Principal', value: principal, color: '#193d35' },
    { name: 'Interest Payable', value: result.baselineTotalInterest, color: '#d99a55' },
  ];

  const sampledChart = useMemo(() => {
    const step = Math.max(1, Math.floor(result.schedule.length / 80));
    return result.schedule.filter((_, idx) => idx % step === 0 || idx === result.schedule.length - 1);
  }, [result.schedule]);

  const handleCsv = () => {
    downloadCsvFile(
      'shrinivesh-loan-amortization.csv',
      ['Period', 'Opening Balance', 'EMI Payment', 'Principal', 'Interest', 'Closing Balance'],
      result.schedule.map((r) => [
        String(r.period),
        r.openingBalance.toFixed(0),
        r.payment.toFixed(0),
        r.principalPaid.toFixed(0),
        r.interestPaid.toFixed(0),
        r.closingBalance.toFixed(0),
      ])
    );
  };

  const freqLabel = frequency === 'quarterly' ? 'Quarterly' : frequency === 'biweekly' ? 'Bi-weekly' : 'Monthly';
  const interestSharePct =
    result.baselineTotalPayable > 0
      ? (result.baselineTotalInterest / result.baselineTotalPayable) * 100
      : 0;

  return (
    <CalculatorShell
      eyebrow="Loans & Debt Calculator · Amortization Schedule"
      title="EMI Calculator"
      description="Calculate reducing-balance loan installments, total interest cost, principal vs interest split, and period-by-period amortization schedules."
      onReset={reset}
      onDownloadCsv={handleCsv}
      pdfFileName="shrinivesh-loan-emi.pdf"
      getPdfSections={() => [
        {
          type: 'summary',
          title: 'Loan Summary',
          items: [
            { label: 'Loan Principal', value: formatINR(principal) },
            { label: 'Interest Rate (p.a.)', value: `${ratePct}%` },
            { label: 'Tenure / Frequency', value: `${tenureYears} Years (${freqLabel})` },
            { label: `${freqLabel} EMI`, value: formatINR(result.periodicPayment) },
            { label: 'Total Interest', value: formatINR(result.baselineTotalInterest) },
            { label: 'Total Payable', value: formatINR(result.baselineTotalPayable) },
          ],
        },
        {
          type: 'table',
          title: `Amortization Schedule (First ${Math.min(36, result.schedule.length)} Periods)`,
          headers: ['Period', 'Opening Balance', 'EMI', 'Principal', 'Interest', 'Closing Balance'],
          rows: result.schedule.slice(0, 36).map((r) => [
            String(r.period),
            formatINR(r.openingBalance),
            formatINR(r.payment),
            formatINR(r.principalPaid),
            formatINR(r.interestPaid),
            formatINR(r.closingBalance),
          ]),
        },
      ]}
      formulas={[
        'EMI = P × r × (1+r)^n / ((1+r)^n − 1), where r = annual rate / payments per year.',
        'At 0% interest, periodic payment simplifies cleanly to Principal / Total Periods.',
      ]}
      assumptions={[
        'Fixed interest rate throughout the tenure; floating-rate resets alter future EMIs or tenures.',
        'Processing fees, taxes, and insurance charges are excluded.',
      ]}
    >
      <div className="rounded-xl border border-border-warm bg-surface p-5 space-y-5">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <SliderInput
            label="Loan principal"
            value={principal}
            min={100000}
            max={50000000}
            step={100000}
            unit="currency"
            onChange={setPrincipal}
          />
          <SliderInput
            label="Interest rate (p.a.)"
            value={ratePct}
            min={0}
            max={24}
            step={0.1}
            unit="percent"
            onChange={setRatePct}
          />
          <SliderInput
            label="Tenure"
            value={tenureYears}
            min={1}
            max={35}
            unit="years"
            onChange={setTenureYears}
          />
          <Select
            label="Payment frequency"
            value={frequency}
            onChange={(e) => setFrequency(e.target.value as PaymentFrequency)}
            options={[
              { value: 'monthly', label: 'Monthly (12/yr)' },
              { value: 'quarterly', label: 'Quarterly (4/yr)' },
              { value: 'biweekly', label: 'Bi-weekly (26/yr)' },
            ]}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <FinancialMetricCard
          label={`${freqLabel} EMI`}
          value={formatINR(result.periodicPayment)}
          subtitle={`Across ${result.baselinePeriods} periods`}
        />
        <FinancialMetricCard
          label="Loan Principal"
          value={formatINR(principal)}
          subtitle={`${(100 - interestSharePct).toFixed(1)}% of total payable`}
        />
        <FinancialMetricCard
          label="Total Interest Payable"
          value={formatINR(result.baselineTotalInterest)}
          subtitle={`${interestSharePct.toFixed(1)}% of total payable`}
        />
        <FinancialMetricCard
          label="Total Amount Payable"
          value={formatINR(result.baselineTotalPayable)}
          subtitle={`Over ${tenureYears} year(s)`}
        />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <ChartContainer
          className="lg:col-span-8"
          title="Loan Balance Reduction Curve"
          subtitle="Remaining loan principal across repayment periods"
          heightClass="h-72"
        >
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={sampledChart} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
              <CartesianGrid stroke="#e8e0d4" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="period"
                tickFormatter={(p: number) => `P${p}`}
                tick={{ fill: '#77766d', fontSize: 11 }}
                axisLine={{ stroke: '#e8e0d4' }}
                tickLine={false}
              />
              <YAxis
                tickFormatter={(v: number) => formatCompactINR(v)}
                tick={{ fill: '#77766d', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={68}
              />
              <Tooltip
                formatter={(v: unknown, name: unknown) => [formatINR(Number(v)), String(name)]}
                contentStyle={{
                  backgroundColor: '#ffffff',
                  borderColor: '#e8e0d4',
                  borderRadius: '8px',
                  fontSize: '12px',
                }}
              />
              <Area
                type="monotone"
                dataKey="closingBalance"
                name="Remaining Balance"
                stroke="#193d35"
                strokeWidth={2}
                fill="#193d35"
                fillOpacity={0.14}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </ChartContainer>

        <ChartContainer
          className="lg:col-span-4"
          title="Principal vs Interest"
          subtitle="Total repayment composition"
          heightClass="h-72"
        >
          <div className="h-60 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={48}
                  outerRadius={72}
                  paddingAngle={2}
                  isAnimationActive={false}
                >
                  {pieData.map((d) => (
                    <Cell key={d.name} fill={d.color} />
                  ))}
                </Pie>
                <Tooltip formatter={(v: unknown) => formatINR(Number(v))} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </ChartContainer>
      </div>

      <div className="rounded-xl border border-border-warm bg-surface overflow-hidden">
        <div className="border-b border-border-warm px-5 py-3.5">
          <h2 className="text-sm font-semibold text-ink">
            Amortization schedule (first 36 periods shown · full schedule in CSV)
          </h2>
        </div>
        <div className="max-h-72 overflow-y-auto overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="sticky top-0 border-b border-border-warm bg-cream-subtle font-semibold text-muted-strong">
              <tr>
                <th className="px-4 py-2">Period</th>
                <th className="px-3 py-2 text-right">Opening</th>
                <th className="px-3 py-2 text-right">EMI</th>
                <th className="px-3 py-2 text-right">Principal</th>
                <th className="px-3 py-2 text-right">Interest</th>
                <th className="px-4 py-2 text-right">Closing</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-warm">
              {result.schedule.slice(0, 36).map((row) => (
                <tr key={row.period}>
                  <td className="px-4 py-2 font-medium">{row.period}</td>
                  <td className="px-3 py-2 text-right tabular-nums text-muted">
                    {formatINR(row.openingBalance)}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">{formatINR(row.payment)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{formatINR(row.principalPaid)}</td>
                  <td className="px-3 py-2 text-right tabular-nums text-[#a63a2b]">
                    {formatINR(row.interestPaid)}
                  </td>
                  <td className="px-4 py-2 text-right font-semibold tabular-nums">
                    {formatINR(row.closingBalance)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </CalculatorShell>
  );
}
