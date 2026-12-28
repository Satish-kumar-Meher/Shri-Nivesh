import { Link, useParams } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { RESEARCH_MODULES } from '@/config/navigation';
import { SuiteLayout } from '@/layouts/SuiteLayout';
import { SectionHeading } from '@/components/ui';
import { CompareFundsTool } from '@/features/research/CompareFundsTool';
import { FundScreenerTool } from '@/features/research/FundScreenerTool';
import { SipBacktestTool } from '@/features/research/SipBacktestTool';
import { CrashRecoveryTool } from '@/features/research/CrashRecoveryTool';
import { RollingReturnsTool } from '@/features/research/RollingReturnsTool';
import { SwpBacktestTool } from '@/features/research/SwpBacktestTool';
import { PointToPointTool } from '@/features/research/PointToPointTool';
import { HistoricalPerformanceTool } from '@/features/research/HistoricalPerformanceTool';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';

const RESEARCH_NAV_LINKS = [
  { label: 'Research Overview', to: '/research' },
  ...RESEARCH_MODULES.map((mod) => ({ label: mod.title, to: mod.to })),
];

export function ResearchHubPage() {
  useDocumentTitle(
    'Mutual Fund Research Tools',
    'Compare funds, screen categories, and backtest SIP/SWP, rolling returns, and market drawdowns.'
  );

  return (
    <SuiteLayout
      suiteTitle="Research Suite"
      navLinks={RESEARCH_NAV_LINKS}
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Research' }]}
    >
      <div className="space-y-6">
        <SectionHeading
          as="h1"
          eyebrow="Research Workbench"
          title="Mutual fund research tools"
          description="Focused research tools built directly on verified AMFI and MFapi historical NAV series."
        />

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {RESEARCH_MODULES.map((mod) => (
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
                Open tool
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </Link>
          ))}
        </div>
      </div>
    </SuiteLayout>
  );
}

function renderActiveResearchTool(slug: string) {
  switch (slug) {
    case 'compare':
      return <CompareFundsTool />;
    case 'screener':
      return <FundScreenerTool />;
    case 'sip-backtest':
      return <SipBacktestTool />;
    case 'crash-recovery':
      return <CrashRecoveryTool />;
    case 'rolling-returns':
      return <RollingReturnsTool />;
    case 'swp-backtest':
      return <SwpBacktestTool />;
    case 'point-to-point':
      return <PointToPointTool />;
    case 'performance':
      return <HistoricalPerformanceTool />;
    default:
      return <CompareFundsTool />;
  }
}

export function ResearchToolPage() {
  const { toolSlug } = useParams();
  const activeModule =
    RESEARCH_MODULES.find((item) => item.slug === (toolSlug ?? 'compare')) ??
    RESEARCH_MODULES.find((item) => item.slug === 'compare') ??
    RESEARCH_MODULES[0];

  useDocumentTitle(activeModule.title, activeModule.description);

  return (
    <SuiteLayout
      suiteTitle="Research Suite"
      navLinks={RESEARCH_NAV_LINKS}
      breadcrumbs={[
        { label: 'Home', to: '/' },
        { label: 'Research', to: '/research' },
        { label: activeModule.title },
      ]}
    >
      {renderActiveResearchTool(activeModule.slug)}
    </SuiteLayout>
  );
}
