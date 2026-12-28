import { Link, useParams } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { CALCULATOR_MODULES } from '@/config/navigation';
import { SuiteLayout } from '@/layouts/SuiteLayout';
import { SectionHeading } from '@/components/ui';
import { SipLumpsumGoalCalculator } from '@/features/financial-planning/SipLumpsumGoalCalculator';
import { SwpCalculator } from '@/features/financial-planning/SwpCalculator';
import { LoanEmiCalculator } from '@/features/financial-planning/LoanEmiCalculator';
import { LifeCoverCalculator } from '@/features/financial-planning/LifeCoverCalculator';
import { RoiCagrCalculator } from '@/features/financial-planning/RoiCagrCalculator';
import { NpvCalculator } from '@/features/financial-planning/NpvCalculator';
import { GoalPlannerTool } from '@/features/financial-planning/GoalPlannerTool';
import { RetirementStressTestTool } from '@/features/financial-planning/RetirementStressTestTool';
import { SwpSustainabilityTool } from '@/features/financial-planning/SwpSustainabilityTool';
import { AssetAllocationTool } from '@/features/financial-planning/AssetAllocationTool';
import { RebalancingTool } from '@/features/financial-planning/RebalancingTool';
import { TaxEstimatorTool } from '@/features/financial-planning/TaxEstimatorTool';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';

const CALCULATOR_NAV_LINKS = [
  { label: `All ${CALCULATOR_MODULES.length} Tools`, to: '/calculators' },
  ...CALCULATOR_MODULES.map((mod) => ({ label: mod.title, to: mod.to })),
];

export function CalculatorsHubPage() {
  useDocumentTitle(
    'Financial Calculators & Tools',
    'Wealth & Goal, SWP, EMI, Life Cover, CAGR & XIRR, NPV, Tax, Rebalancing, and Planning tools.'
  );

  return (
    <SuiteLayout
      suiteTitle="Financial Tools"
      navLinks={CALCULATOR_NAV_LINKS}
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Tools' }]}
    >
      <div className="space-y-6">
        <SectionHeading
          as="h1"
          eyebrow="Planning, Tax & Return Calculators"
          title="Financial tools"
          description="Twelve deterministic calculators and wealth planning tools built around transparent formulas, Indian rupee formatting, and clearly labeled assumptions."
        />

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {CALCULATOR_MODULES.map((mod) => (
            <Link
              key={mod.slug}
              to={mod.to}
              className="group flex flex-col justify-between rounded-xl border border-border-warm bg-surface p-5 transition-colors hover:border-forest/40"
            >
              <div>
                <p className="text-xs text-muted">{mod.group}</p>
                <h2 className="mt-1.5 text-base font-semibold text-ink group-hover:text-forest transition-colors">
                  {mod.title}
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-strong">
                  {mod.description}
                </p>
              </div>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-forest">
                Open calculator
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </Link>
          ))}
        </div>
      </div>
    </SuiteLayout>
  );
}

function renderCalculatorBySlug(slug: string) {
  switch (slug) {
    case 'wealth-calculator':
      return <SipLumpsumGoalCalculator key={slug} defaultMode="sip" />;
    case 'swp':
      return <SwpCalculator key={slug} />;
    case 'emi':
      return <LoanEmiCalculator key={slug} />;
    case 'life-cover':
      return <LifeCoverCalculator key={slug} />;
    case 'cagr-xirr':
      return <RoiCagrCalculator key={slug} defaultMode="standard" />;
    case 'npv':
      return <NpvCalculator key={slug} />;
    case 'goal-planner':
      return <GoalPlannerTool key={slug} />;
    case 'retirement-stress-test':
      return <RetirementStressTestTool key={slug} />;
    case 'swp-sustainability':
      return <SwpSustainabilityTool key={slug} />;
    case 'asset-allocation':
      return <AssetAllocationTool key={slug} />;
    case 'rebalancing':
      return <RebalancingTool key={slug} />;
    case 'tax-estimator':
      return <TaxEstimatorTool key={slug} />;
    default:
      return <SipLumpsumGoalCalculator key="wealth-calculator" defaultMode="sip" />;
  }
}

export function CalculatorToolPage() {
  const { calcSlug } = useParams();
  const activeModule = CALCULATOR_MODULES.find((item) => item.slug === calcSlug) ?? CALCULATOR_MODULES[0];

  useDocumentTitle(activeModule.title, activeModule.description);

  return (
    <SuiteLayout
      suiteTitle="Financial Tools"
      navLinks={CALCULATOR_NAV_LINKS}
      breadcrumbs={[
        { label: 'Home', to: '/' },
        { label: 'Tools', to: '/calculators' },
        { label: activeModule.title },
      ]}
    >
      {renderCalculatorBySlug(activeModule.slug)}
    </SuiteLayout>
  );
}
