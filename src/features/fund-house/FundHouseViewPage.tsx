import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowDown, Building2, Check, Link2 } from 'lucide-react';
import { RESEARCH_MODULES } from '@/config/navigation';
import { SuiteLayout } from '@/layouts/SuiteLayout';
import { ErrorState, TableSkeleton } from '@/components/ui';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import {
  getFundHouseDetails,
  getFundHousePeers,
  getFundHousePerformance,
  getFundHouses,
} from '@/services/fundHouseService';
import { computeAmcLiveStats, getPlanSchemeCode } from '@/utils/fundHouseMath';
import { cn } from '@/utils/cn';
import { FundHouseSelector } from './FundHouseSelector';
import { FundHouseDirectory } from './FundHouseDirectory';
import { FundHouseSummary } from './FundHouseSummary';
import { FundHouseCategoryAllocation } from './FundHouseCategoryAllocation';
import { FundHousePeerDistribution } from './FundHousePeerDistribution';
import { FundHouseSchemeTable } from './FundHouseSchemeTable';
import { FundHouseOfficialLinksSection } from './FundHouseOfficialLinks';
import { FundHouseMethodology } from './FundHouseMethodology';
import type { SchemeMetricsSummary } from '@/types';
import type {
  FundHouseDetailResponse,
  FundHouseDirectoryResponse,
  FundHousePeerResponse,
  FundHousePlanFilter,
} from '@/types/fundHouse';

const RESEARCH_NAV_LINKS = [
  { label: 'Research Overview', to: '/research' },
  ...RESEARCH_MODULES.map((mod) => ({ label: mod.title, to: mod.to })),
];

export function FundHouseViewPage() {
  const { amcSlug } = useParams<{ amcSlug?: string }>();
  const navigate = useNavigate();

  const [includeClosedEnded, setIncludeClosedEnded] = useState(false);

  const [directory, setDirectory] = useState<FundHouseDirectoryResponse | null>(null);
  const [directoryLoading, setDirectoryLoading] = useState(true);
  const [directoryError, setDirectoryError] = useState<string | null>(null);

  const [detail, setDetail] = useState<FundHouseDetailResponse | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const [planType, setPlanType] = useState<FundHousePlanFilter>('Direct');
  const [copied, setCopied] = useState(false);

  // Shared live MFapi metrics cache for the active page (used by both Hero Cards & Fund Table)
  const [metricsByCode, setMetricsByCode] = useState<Record<string, SchemeMetricsSummary>>({});
  const [loadingCodes, setLoadingCodes] = useState<Set<string>>(new Set());
  const requestedCodesRef = useRef<Set<string>>(new Set());
  const isMountedRef = useRef(true);

  // Live cross-AMC peer quartiles for selected AMC & plan
  const [peerData, setPeerData] = useState<FundHousePeerResponse | null>(null);
  const [peerLoading, setPeerLoading] = useState(false);
  const [peerError, setPeerError] = useState<string | null>(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useDocumentTitle(
    detail ? `${detail.name}: all its funds` : 'Fund house view',
    detail
      ? `Every ${detail.name} mutual fund in one place: category mix, live MFapi trailing returns, risk, and cross-AMC peer quartiles.`
      : 'Pick a fund house and see all its open-ended funds in one place: category mix, live MFapi returns, and peer rankings.'
  );

  const loadDirectory = useCallback(async (withClosed: boolean) => {
    setDirectoryLoading(true);
    setDirectoryError(null);
    try {
      const res = await getFundHouses(withClosed);
      if (isMountedRef.current) setDirectory(res);
    } catch (err) {
      if (isMountedRef.current) {
        setDirectoryError(
          err instanceof Error ? err.message : 'Unable to load the fund house directory right now.'
        );
      }
    } finally {
      if (isMountedRef.current) setDirectoryLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDirectory(includeClosedEnded);
  }, [includeClosedEnded, loadDirectory]);

  const loadDetail = useCallback(async (slug: string, withClosed: boolean) => {
    setDetailLoading(true);
    setDetailError(null);
    try {
      const res = await getFundHouseDetails(slug, withClosed);
      if (isMountedRef.current) setDetail(res);
    } catch (err) {
      if (isMountedRef.current) {
        setDetail(null);
        setDetailError(
          err instanceof Error ? err.message : 'Unable to load details for this fund house.'
        );
      }
    } finally {
      if (isMountedRef.current) setDetailLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!amcSlug) {
      setDetail(null);
      setDetailError(null);
      setDetailLoading(false);
      setPeerData(null);
      return;
    }
    void loadDetail(amcSlug.toLowerCase(), includeClosedEnded);
  }, [amcSlug, includeClosedEnded, loadDetail]);

  // Fetch real cross-AMC category peer quartiles whenever AMC or plan changes
  useEffect(() => {
    if (!amcSlug) return;
    let cancelled = false;
    setPeerLoading(true);
    setPeerError(null);
    getFundHousePeers(amcSlug.toLowerCase(), planType)
      .then((res) => {
        if (!cancelled && isMountedRef.current) setPeerData(res);
      })
      .catch((err) => {
        if (!cancelled && isMountedRef.current) {
          setPeerData(null);
          setPeerError(
            err instanceof Error
              ? err.message
              : 'Unable to compute live cross-AMC category peer quartiles right now.'
          );
        }
      })
      .finally(() => {
        if (!cancelled && isMountedRef.current) setPeerLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [amcSlug, planType]);

  // Stable callback to batch-load MFapi metrics without infinite re-renders
  const handleRequestCodes = useCallback((codes: string[]) => {
    const missing = codes.filter((c) => /^\d{4,8}$/.test(c) && !requestedCodesRef.current.has(c));
    if (missing.length === 0) return;

    missing.forEach((c) => requestedCodesRef.current.add(c));
    setLoadingCodes((prev) => {
      const next = new Set(prev);
      missing.forEach((c) => next.add(c));
      return next;
    });

    void getFundHousePerformance(missing).then((fetched) => {
      if (!isMountedRef.current) return;
      setMetricsByCode((prev) => ({ ...prev, ...fetched }));
      setLoadingCodes((prev) => {
        const next = new Set(prev);
        missing.forEach((c) => next.delete(c));
        return next;
      });
    });
  }, []);

  // Warm up hero summary card metrics for the AMC's active schemes (first 40 funds on load)
  useEffect(() => {
    if (!detail) return;
    const warmCodes = detail.schemes
      .slice(0, 40)
      .map((s) => getPlanSchemeCode(s, planType))
      .filter((c): c is string => Boolean(c));
    if (warmCodes.length > 0) handleRequestCodes(warmCodes);
  }, [detail, planType, handleRequestCodes]);

  const liveStats = useMemo(
    () =>
      detail
        ? computeAmcLiveStats(detail.schemes, metricsByCode, planType)
        : {
            avg3YCagr: null,
            avg5YCagr: null,
            count3Y: 0,
            count5Y: 0,
            top3YFund: null,
            longestFund: null,
            avgConsistency3YPosPct: null,
            evaluatedCount: 0,
          },
    [detail, metricsByCode, planType]
  );

  const handleSelectAmc = (slug: string | null) => {
    if (!slug) {
      navigate('/research/fund-house');
    } else {
      navigate(`/research/fund-house/${slug}`);
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API may be blocked in restricted iframes
    }
  };

  const scrollToWorkspace = () => {
    document.getElementById('fund-house-workspace')?.scrollIntoView({ behavior: 'smooth' });
  };

  const breadcrumbs = amcSlug
    ? [
        { label: 'Home', to: '/' },
        { label: 'Research', to: '/research' },
        { label: 'Fund house view', to: '/research/fund-house' },
        { label: detail?.shortName ?? amcSlug },
      ]
    : [
        { label: 'Home', to: '/' },
        { label: 'Research', to: '/research' },
        { label: 'Fund house view' },
      ];

  return (
    <SuiteLayout
      suiteTitle="Research Suite"
      navLinks={RESEARCH_NAV_LINKS}
      breadcrumbs={breadcrumbs}
    >
      <div className="space-y-6">
        {/* Reference-matched Page Header */}
        <header className="space-y-3">
          <p className="text-xs font-semibold text-forest">
            Mutual fund research · Free to use
          </p>

          <div className="flex items-start gap-3.5">
            <span className="mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-forest/10 text-forest">
              <Building2 className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-[32px] sm:leading-tight">
                {detail ? `${detail.name}: all its funds` : 'Fund house view'}
              </h1>
              <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted-strong sm:text-[15px]">
                {detail
                  ? `Every open-ended ${detail.name} fund in one place: where its line-up sits, how its funds have done against their own category peers, and the full list.`
                  : 'Pick a fund house and see all its funds in one place: how its line-up is spread across categories, how its funds have done against their peers, and the full list.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-1">
            <button
              type="button"
              onClick={() => {
                void handleCopyLink();
              }}
              className="inline-flex h-9 items-center gap-2 rounded-full border border-border-warm bg-surface px-4 text-xs font-semibold text-ink transition-colors hover:border-forest/50 hover:text-forest"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-forest" aria-hidden="true" />
                  <span>Link copied</span>
                </>
              ) : (
                <>
                  <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Copy page link</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={scrollToWorkspace}
              className="inline-flex items-center gap-1 text-xs font-semibold text-forest hover:underline"
            >
              <span>Go to research workspace</span>
              <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* Searchable AMC Selector Card */}
        <div
          id="fund-house-workspace"
          className="scroll-mt-24 rounded-2xl border border-border-warm bg-surface p-5"
        >
          <FundHouseSelector
            amcs={directory?.items ?? []}
            selectedSlug={amcSlug?.toLowerCase() ?? null}
            onSelect={handleSelectAmc}
            disabled={directoryLoading || !directory}
          />
        </div>

        {/* Main Content: Directory vs Selected AMC Overview */}
        {!amcSlug ? (
          directoryLoading ? (
            <TableSkeleton rows={10} />
          ) : directoryError ? (
            <ErrorState
              title="Could not load fund houses"
              message={directoryError}
              onRetry={() => {
                void loadDirectory(includeClosedEnded);
              }}
            />
          ) : directory ? (
            <FundHouseDirectory
              data={directory}
              onSelectAmc={(slug) => handleSelectAmc(slug)}
              includeClosedEnded={includeClosedEnded}
              onToggleClosedEnded={setIncludeClosedEnded}
            />
          ) : null
        ) : detailLoading ? (
          <TableSkeleton rows={10} />
        ) : detailError ? (
          <ErrorState
            title="Fund house unavailable"
            message={detailError}
            onRetry={() => {
              if (amcSlug) void loadDetail(amcSlug, includeClosedEnded);
            }}
          />
        ) : detail ? (
          <div className="space-y-6">
            {/* 4 Hero Summary Cards (Card 1 deep forest) */}
            <FundHouseSummary
              amcName={detail.name}
              summary={detail.summary}
              liveStats={liveStats}
              planType={planType}
              loadingReturns={loadingCodes.size > 0}
            />

            {/* Full-Width Category Mix & Top Categories */}
            <FundHouseCategoryAllocation
              allocation={detail.categoryAllocation}
              topSubCategories={detail.topSubCategories}
            />

            {/* Horizontal RETURNS SHOWN FOR Bar matching reference screenshot */}
            <div className="flex flex-col gap-3 rounded-2xl border border-border-warm bg-surface px-5 py-4 sm:flex-row sm:items-center sm:gap-5">
              <div className="flex items-center gap-3 shrink-0">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                  Returns shown for
                </span>
                <div
                  role="group"
                  aria-label="Plan type for returns"
                  className="inline-flex rounded-full border border-border-warm bg-cream-subtle p-0.5"
                >
                  {(['Direct', 'Regular'] as const).map((plan) => {
                    const active = planType === plan;
                    return (
                      <button
                        key={plan}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setPlanType(plan)}
                        className={cn(
                          'rounded-full px-4 py-1.5 text-xs font-semibold transition-colors',
                          active
                            ? 'bg-forest text-white shadow-sm'
                            : 'text-muted-strong hover:text-ink'
                        )}
                      >
                        {plan}
                      </button>
                    );
                  })}
                </div>
              </div>
              <p className="text-xs leading-relaxed text-muted-strong">
                Changes the track record, peer quartiles, and the fund list below. Fund counts above are the same for both plans.
              </p>
            </div>

            {/* 2-Column Track Record Against Peers (live cross-AMC MFapi quartiles!) */}
            <FundHousePeerDistribution
              planType={planType}
              periods={peerData?.periods ?? null}
              loading={peerLoading}
              error={peerError}
              evaluatedPeers={peerData?.evaluatedPeers}
              totalPeers={peerData?.totalPeers}
            />

            {/* Full Scheme Table */}
            <FundHouseSchemeTable
              schemes={detail.schemes}
              planType={planType}
              metricsByCode={metricsByCode}
              loadingCodes={loadingCodes}
              peerBySchemeCode={peerData?.bySchemeCode ?? {}}
              onRequestCodes={handleRequestCodes}
            />

            {/* Official AMC Links */}
            <FundHouseOfficialLinksSection
              shortName={detail.shortName}
              links={detail.officialLinks}
            />
          </div>
        ) : null}

        {/* 2-Column Methodology + Deep Forest WhatsApp Card + Risk Disclaimer */}
        <FundHouseMethodology amcName={detail?.name ?? null} />
      </div>
    </SuiteLayout>
  );
}
