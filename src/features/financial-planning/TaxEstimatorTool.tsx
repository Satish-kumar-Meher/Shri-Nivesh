import { useMemo, useState } from 'react';
import { CalculatorShell } from './CalculatorShell';
import { SliderInput } from './SliderInput';
import { cn } from '@/utils/cn';
import { formatCompactINR, formatINR } from '@/utils/currency';
import {
  DEFAULT_TAX_INPUTS,
  EQUITY_LTCG_EXEMPTION_LIMIT,
  calculateMutualFundTax,
  downloadPlanningCsv,
  type MfTaxClassification,
  type MfTaxInput,
} from '@/utils/planningSuite';

const CLASSIFICATIONS: Array<{ id: MfTaxClassification; label: string }> = [
  { id: 'equity', label: 'Equity (≥65%)' },
  { id: 'debt', label: 'Debt (Sec 50AA)' },
  { id: 'hybrid-gold', label: 'Hybrid / Gold' },
];

export function TaxEstimatorTool() {
  const [inputs, setInputs] = useState<MfTaxInput>(DEFAULT_TAX_INPUTS);

  const result = useMemo(() => calculateMutualFundTax(inputs), [inputs]);

  const update = <K extends keyof MfTaxInput>(key: K, val: MfTaxInput[K]) => {
    setInputs((prev) => ({ ...prev, [key]: val }));
  };

  const handleDownloadCsv = () => {
    downloadPlanningCsv(
      'shrinivesh-mf-tax-estimate.csv',
      ['Line Item', 'Amount (INR)'],
      [
        ['Classification', result.classification],
        ['Gain Type', `${result.gainType} (${result.sectionLabel})`],
        ['Purchase Cost', inputs.purchaseCost],
        ['Redemption Value', inputs.redemptionValue],
        ['Gross Capital Gain', Math.round(result.grossGain)],
        ['Exemption Applied (Sec 112A)', Math.round(result.exemptionApplied)],
        ['Taxable Gain', Math.round(result.taxableGain)],
        [`Base Tax (@ ${result.applicableRatePct}%)`, Math.round(result.baseTax)],
        [`Surcharge (@ ${inputs.surchargePct}%)`, Math.round(result.surchargeAmount)],
        ['Health & Education Cess (4%)', Math.round(result.cessAmount)],
        ['Total Estimated Tax', Math.round(result.totalTax)],
        ['Net Post-Tax Proceeds', Math.round(result.netPostTaxProceeds)],
      ]
    );
  };

  return (
    <CalculatorShell
      eyebrow="Tools · Effective 23 July 2024 · Finance (No. 2) Act, 2024"
      title="Indian Mutual Fund Tax Estimator"
      description="Estimate short-term and long-term capital gains tax, ₹1.25L equity LTCG exemption, surcharge, and 4% Health & Education Cess under effective-dated Indian tax rules."
      formulas={[
        'Equity (≥65% domestic equity): ≤12 mos STCG taxed at 20% (Sec 111A); >12 mos LTCG taxed at 12.5% above ₹1,25,000/FY exemption (Sec 112A).',
        'Specified Debt funds (Sec 50AA): Deemed STCG taxed at your applicable income tax slab rate.',
        'Non-equity Hybrid / Gold funds: ≤24 mos taxed at slab rate; >24 mos LTCG taxed at 12.5% without indexation (Sec 112).',
        '4% Health & Education Cess applies on (Base Tax + Surcharge).',
      ]}
      assumptions={[
        'Reflects Income Tax Act, 1961 (Sections 111A, 112A, 112, 50AA) as amended by Finance (No. 2) Act, 2024.',
        'Does not account for pre-31 Jan 2018 grandfathering, capital loss set-offs, NRI TDS, or STT/stamp duty.',
        'Educational estimate only; consult a Chartered Accountant for filing decisions.',
      ]}
      onReset={() => setInputs(DEFAULT_TAX_INPUTS)}
      onDownloadCsv={handleDownloadCsv}
      pdfFileName="shrinivesh-mf-tax-estimate.pdf"
      getPdfSections={() => [
        {
          type: 'summary',
          title: 'User Inputs & Tax Summary',
          items: [
            { label: 'Classification', value: result.classification.toUpperCase() },
            { label: 'Holding Period', value: `${inputs.holdingMonths} months` },
            { label: 'Purchase Cost', value: formatINR(inputs.purchaseCost) },
            { label: 'Redemption Value', value: formatINR(inputs.redemptionValue) },
            { label: 'Applicable Rate / Surcharge', value: `${result.applicableRatePct}% / ${inputs.surchargePct}%` },
            { label: 'Gain Type', value: `${result.gainType} (${result.sectionLabel})` },
            { label: 'Total Estimated Tax', value: formatINR(result.totalTax) },
            { label: 'Net Post-Tax Proceeds', value: formatINR(result.netPostTaxProceeds) },
          ],
        },
        {
          type: 'table',
          title: 'Detailed Tax Computation',
          headers: ['Line Item', 'Amount (INR)'],
          rows: [
            ['Purchase Cost', formatINR(inputs.purchaseCost)],
            ['Redemption Value', formatINR(inputs.redemptionValue)],
            ['Gross Capital Gain', formatINR(result.grossGain)],
            ['Exemption Applied (Sec 112A)', formatINR(result.exemptionApplied)],
            ['Taxable Gain', formatINR(result.taxableGain)],
            [`Base Tax (@ ${result.applicableRatePct}%)`, formatINR(result.baseTax)],
            [`Surcharge (@ ${inputs.surchargePct}%)`, formatINR(result.surchargeAmount)],
            ['Health & Education Cess (4%)', formatINR(result.cessAmount)],
            ['Total Estimated Tax', formatINR(result.totalTax)],
            ['Net Post-Tax Proceeds', formatINR(result.netPostTaxProceeds)],
          ],
        },
      ]}
    >
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left Inputs Panel */}
        <section className="rounded-xl border border-border-warm bg-surface p-5 space-y-5 lg:col-span-5">
          <h2 className="text-base font-bold text-ink">Redemption Details</h2>

          <div className="space-y-2">
            <p className="text-xs font-semibold text-ink">Mutual Fund Tax Classification</p>
            <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-cream-subtle p-1">
              {CLASSIFICATIONS.map((c) => {
                const active = inputs.classification === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => update('classification', c.id)}
                    className={cn(
                      'rounded-md px-2 py-2 text-xs font-medium transition-colors whitespace-nowrap',
                      active
                        ? 'bg-forest text-white shadow-sm'
                        : 'text-muted-strong hover:text-ink'
                    )}
                  >
                    {c.label}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="block space-y-1.5 text-xs">
            <span className="flex items-center justify-between">
              <span className="font-semibold text-ink">Purchase Cost</span>
              <span className="font-medium text-forest tabular-nums">
                {formatCompactINR(inputs.purchaseCost)}
              </span>
            </span>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted">
                ₹
              </span>
              <input
                type="number"
                min={0}
                step={25000}
                value={inputs.purchaseCost}
                onChange={(e) =>
                  update('purchaseCost', Math.max(0, Number(e.target.value) || 0))
                }
                className="h-10 w-full rounded-lg border border-border-warm bg-cream-subtle/50 pl-7 pr-3 text-sm font-medium text-ink tabular-nums focus:border-forest focus:bg-surface focus:outline-none"
              />
            </div>
          </label>

          <label className="block space-y-1.5 text-xs">
            <span className="flex items-center justify-between">
              <span className="font-semibold text-ink">Redemption Value</span>
              <span className="font-medium text-forest tabular-nums">
                {formatCompactINR(inputs.redemptionValue)}
              </span>
            </span>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted">
                ₹
              </span>
              <input
                type="number"
                min={0}
                step={25000}
                value={inputs.redemptionValue}
                onChange={(e) =>
                  update('redemptionValue', Math.max(0, Number(e.target.value) || 0))
                }
                className="h-10 w-full rounded-lg border border-border-warm bg-cream-subtle/50 pl-7 pr-3 text-sm font-medium text-ink tabular-nums focus:border-forest focus:bg-surface focus:outline-none"
              />
            </div>
          </label>

          <SliderInput
            label="Holding Period (Months)"
            value={inputs.holdingMonths}
            min={1}
            max={120}
            step={1}
            unit="number"
            onChange={(val) => update('holdingMonths', Math.max(1, Math.round(val)))}
            helper={
              inputs.classification === 'equity'
                ? 'Equity LTCG applies after 12 months.'
                : inputs.classification === 'debt'
                  ? 'Specified debt funds are taxed at slab rate regardless of holding period.'
                  : 'Hybrid / Gold LTCG applies after 24 months.'
            }
          />

          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1 text-xs">
              <span className="font-semibold text-ink">Income Tax Slab Rate (%)</span>
              <input
                type="number"
                min={0}
                max={42}
                step={1}
                value={inputs.slabRatePct}
                onChange={(e) => update('slabRatePct', Math.max(0, Number(e.target.value) || 0))}
                className="h-10 w-full rounded-lg border border-border-warm bg-cream-subtle/50 px-3 text-sm font-medium text-ink tabular-nums focus:border-forest focus:bg-surface focus:outline-none"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-semibold text-ink">Applicable Surcharge (%)</span>
              <input
                type="number"
                min={0}
                max={37}
                step={1}
                value={inputs.surchargePct}
                onChange={(e) => update('surchargePct', Math.max(0, Number(e.target.value) || 0))}
                className="h-10 w-full rounded-lg border border-border-warm bg-cream-subtle/50 px-3 text-sm font-medium text-ink tabular-nums focus:border-forest focus:bg-surface focus:outline-none"
              />
            </label>
          </div>

          <label className="block space-y-1.5 text-xs">
            <span className="flex items-center justify-between gap-2">
              <span className="font-semibold text-ink">
                Equity LTCG Exemption Used
              </span>
              <span className="text-[11px] text-muted whitespace-nowrap shrink-0 tabular-nums">
                Max {formatINR(EQUITY_LTCG_EXEMPTION_LIMIT)}
              </span>
            </span>
            <input
              type="number"
              min={0}
              max={EQUITY_LTCG_EXEMPTION_LIMIT}
              step={5000}
              value={inputs.usedEquityExemption}
              onChange={(e) =>
                update(
                  'usedEquityExemption',
                  Math.max(0, Math.min(EQUITY_LTCG_EXEMPTION_LIMIT, Number(e.target.value) || 0))
                )
              }
              className="h-10 w-full rounded-lg border border-border-warm bg-cream-subtle/50 px-3 text-sm font-medium text-ink tabular-nums focus:border-forest focus:bg-surface focus:outline-none"
            />
          </label>
        </section>

        {/* Right Computation Output */}
        <div className="space-y-5 lg:col-span-7">
          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
            <article className="rounded-xl border border-border-warm bg-surface p-4">
              <p className="text-xs text-muted">Gain Classification</p>
              <p className="mt-1 text-xl font-bold text-ink">{result.gainType}</p>
              <p className="mt-0.5 text-[11px] text-muted">{result.sectionLabel}</p>
            </article>
            <article className="rounded-xl border border-border-warm bg-surface p-4">
              <p className="text-xs text-muted">Gross Capital Gain</p>
              <p
                className={cn(
                  'mt-1 text-xl font-bold tabular-nums',
                  result.grossGain < 0 ? 'text-negative' : 'text-ink'
                )}
              >
                {formatINR(result.grossGain)}
              </p>
            </article>
            <article className="rounded-xl bg-forest p-4 text-white">
              <p className="text-xs text-white/75">Estimated Total Tax</p>
              <p className="mt-1 text-xl font-bold tabular-nums">
                {formatINR(result.totalTax)}
              </p>
              <p className="mt-0.5 text-[11px] text-white/70 tabular-nums">
                {result.grossGain > 0
                  ? `Effective ${result.effectiveTaxOnGainPct.toFixed(1)}% of gain`
                  : 'No tax on loss'}
              </p>
            </article>
            <article className="rounded-xl border border-border-warm bg-surface p-4">
              <p className="text-xs text-muted">Net Post-Tax Proceeds</p>
              <p className="mt-1 text-xl font-bold text-positive tabular-nums">
                {formatINR(result.netPostTaxProceeds)}
              </p>
            </article>
          </div>

          <section className="rounded-xl border border-border-warm bg-surface overflow-hidden">
            <div className="border-b border-border-warm px-5 py-3.5">
              <h2 className="text-base font-bold text-ink">Step-by-Step Tax Computation</h2>
              <p className="mt-0.5 text-xs text-muted">{result.ruleSummary}</p>
            </div>
            <div className="divide-y divide-border-warm/80 text-sm">
              <div className="flex items-center justify-between px-5 py-3">
                <span className="text-muted-strong">Gross Capital Gain</span>
                <span className="font-semibold text-ink tabular-nums">
                  {formatINR(result.grossGain)}
                </span>
              </div>
              <div className="flex items-center justify-between px-5 py-3">
                <span className="text-muted-strong">
                  Exemption Applied (Sec 112A up to ₹1.25L)
                </span>
                <span className="font-semibold text-positive tabular-nums">
                  {result.exemptionApplied > 0
                    ? `−${formatINR(result.exemptionApplied)}`
                    : '₹0'}
                </span>
              </div>
              <div className="flex items-center justify-between px-5 py-3">
                <span className="text-muted-strong">Taxable Gain</span>
                <span className="font-semibold text-ink tabular-nums">
                  {formatINR(result.taxableGain)}
                </span>
              </div>
              <div className="flex items-center justify-between px-5 py-3">
                <span className="text-muted-strong">
                  Base Capital Gains Tax (@ {result.applicableRatePct}%)
                </span>
                <span className="font-semibold text-ink tabular-nums">
                  {formatINR(result.baseTax)}
                </span>
              </div>
              <div className="flex items-center justify-between px-5 py-3">
                <span className="text-muted-strong">
                  Surcharge (@ {inputs.surchargePct}%)
                </span>
                <span className="font-semibold text-ink tabular-nums">
                  {formatINR(result.surchargeAmount)}
                </span>
              </div>
              <div className="flex items-center justify-between px-5 py-3">
                <span className="text-muted-strong">Health &amp; Education Cess (4%)</span>
                <span className="font-semibold text-ink tabular-nums">
                  {formatINR(result.cessAmount)}
                </span>
              </div>
              <div className="flex items-center justify-between bg-cream-subtle/60 px-5 py-3.5">
                <span className="font-bold text-ink">Total Estimated Tax Outflow</span>
                <span className="font-bold text-forest tabular-nums">
                  {formatINR(result.totalTax)}
                </span>
              </div>
            </div>
          </section>
        </div>
      </div>
    </CalculatorShell>
  );
}
