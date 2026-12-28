import { useMemo } from 'react';
import { ShieldCheck, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui';
import { usePortfolioStore } from '@/store/usePortfolioStore';
import { useSchemeDetailsBatch } from '@/features/research/useSchemeDetailsBatch';
import {
  analyzePortfolioOverview,
  computePortfolioRiskAnalytics,
  consolidatePortfolioHoldings,
} from '@/utils/portfolioXRay';
import type { NavDataPoint } from '@/utils/mfReturns';
import { XRayEmptyState } from './XRayEmptyState';
import { XRayOverviewView } from './XRayOverviewView';
import { XRayImportView } from './XRayImportView';
import { XRayAllocationView } from './XRayAllocationView';
import { XRayRiskView } from './XRayRiskView';
import { XRayCompareView } from './XRayCompareView';
import { XRayReportView } from './XRayReportView';

interface PortfolioXRayWorkspaceProps {
  section: string;
}

export function PortfolioXRayWorkspace({ section }: PortfolioXRayWorkspaceProps) {
  const {
    schemes,
    cashFlows,
    riskFreeRatePct,
    clearAll,
  } = usePortfolioStore();

  // Query public AMFI historical NAV series strictly by public scheme codes
  const amfiCodes = useMemo(
    () => schemes.map((s) => s.schemeCode).filter((c) => /^\d{4,8}$/.test(c)),
    [schemes]
  );
  const { details, isLoading: navLoading } = useSchemeDetailsBatch(amfiCodes);

  const navSeriesByCode = useMemo(() => {
    const map: Record<string, NavDataPoint[]> = {};
    for (const d of details) {
      map[d.scheme.schemeCode] = d.points;
    }
    return map;
  }, [details]);

  const overview = useMemo(
    () => analyzePortfolioOverview(schemes, cashFlows, {}),
    [schemes, cashFlows]
  );
  const xray = useMemo(
    () => consolidatePortfolioHoldings(schemes, {}),
    [schemes]
  );
  const risk = useMemo(
    () => computePortfolioRiskAnalytics(schemes, navSeriesByCode, riskFreeRatePct),
    [schemes, navSeriesByCode, riskFreeRatePct]
  );

  if (schemes.length === 0 && section !== 'import') {
    return <XRayEmptyState />;
  }

  return (
    <div className="space-y-5">
      {/* Persistent Privacy Status Strip */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border-warm bg-cream-subtle px-4 py-2.5 text-xs">
        <span className="inline-flex items-center gap-1.5 font-medium text-forest">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Local-only portfolio values</span>
        </span>
        {schemes.length > 0 ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={clearAll}
            className="text-muted hover:text-[#a63a2b]"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Clear data</span>
          </Button>
        ) : null}
      </div>

      {section === 'import' && <XRayImportView />}
      {section === 'overview' && <XRayOverviewView overview={overview} xray={xray} />}
      {section === 'allocation' && <XRayAllocationView overview={overview} xray={xray} />}
      {section === 'risk' && <XRayRiskView risk={risk} isLoading={navLoading && !risk} />}
      {section === 'compare' && (
        <XRayCompareView
          schemes={schemes}
          navSeriesByCode={navSeriesByCode}
          risk={risk}
          isLoading={navLoading && !risk}
        />
      )}
      {section === 'report' && (
        <XRayReportView
          overview={overview}
          risk={risk}
        />
      )}
    </div>
  );
}
