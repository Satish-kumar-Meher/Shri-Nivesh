import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, ArrowLeft, ArrowRight } from 'lucide-react';
import {
  Breadcrumb,
  Button,
  EmptyState,
  ErrorState,
  FinancialMetricCard,
  PageContainer,
  SectionHeading,
  TableSkeleton,
  Tabs,
} from '@/components/ui';
import { SchemeNavChart } from '@/features/mutual-funds/SchemeNavChart';
import { SchemeReturnsTab } from '@/features/mutual-funds/SchemeReturnsTab';
import { SchemeRiskTab } from '@/features/mutual-funds/SchemeRiskTab';
import { queryKeys } from '@/api/queryKeys';
import { MfApiError, fetchMfSchemeDetail } from '@/services/mfApiService';
import { calculateNavRiskMetrics, calculateTrailingReturns } from '@/utils/mfReturns';
import { formatNav, formatPercent } from '@/utils/currency';
import { formatDisplayDate } from '@/utils/date';
import { useDocumentTitle, useJsonLd } from '@/hooks/useDocumentTitle';

type DetailTab = 'overview' | 'returns' | 'risk';

function isOlderThanDays(isoDate: string | null, days: number): boolean {
  if (!isoDate) return false;
  const parsed = Date.parse(`${isoDate}T00:00:00Z`);
  if (!Number.isFinite(parsed)) return false;
  return Date.now() - parsed > days * 86_400_000;
}

export function SchemeDetailsPage() {
  const { schemeCode = '' } = useParams();
  const [activeTab, setActiveTab] = useState<DetailTab>('overview');

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: queryKeys.mutualFunds.detail(schemeCode),
    queryFn: () => fetchMfSchemeDetail(schemeCode),
    enabled: Boolean(schemeCode),
    staleTime: 30 * 60 * 1000,
    retry: (failureCount, err) => {
      if (err instanceof MfApiError && (err.status === 400 || err.status === 404)) {
        return false;
      }
      return failureCount < 1;
    },
  });

  const scheme = data?.scheme ?? null;
  const points = useMemo(() => data?.points ?? [], [data?.points]);

  const trailingMap = useMemo(() => {
    const rows = calculateTrailingReturns(points);
    return new Map(rows.map((r) => [r.period, r]));
  }, [points]);

  const riskSummary = useMemo(() => calculateNavRiskMetrics(points), [points]);

  const oneYear = trailingMap.get('1Y');
  const threeYear = trailingMap.get('3Y');
  const fiveYear = trailingMap.get('5Y');
  const navStaleNotice = scheme?.latestNavDate ? isOlderThanDays(scheme.latestNavDate, 7) : false;
  const isNotFound = error instanceof MfApiError && (error.status === 404 || error.status === 400);

  useDocumentTitle(
    scheme ? scheme.fullName : `Scheme ${schemeCode}`,
    scheme
      ? `${scheme.fullName} (${scheme.fundHouse}) — Live NAV, trailing returns, SIP/lumpsum backtests, and drawdown analytics on ShriNivesh.`
      : 'Live Indian mutual fund scheme research: historical NAV chart, trailing returns, actual NAV SIP/lumpsum backtests, drawdown risk, and disclosures.'
  );

  const schemeJsonLd = useMemo(() => {
    if (!scheme) return null;
    return {
      '@context': 'https://schema.org',
      '@type': 'FinancialProduct',
      name: scheme.fullName,
      category: `${scheme.assetClass} - ${scheme.subCategory}`,
      provider: {
        '@type': 'Organization',
        name: scheme.fundHouse,
      },
      url: `https://www.shrinivesh.com/mutual-funds/${scheme.schemeCode}`,
    };
  }, [scheme]);

  useJsonLd('scheme-details', schemeJsonLd);

  return (
    <PageContainer className="py-6 sm:py-8 lg:py-10 space-y-6">
      <Breadcrumb
        items={[
          { label: 'Home', to: '/' },
          { label: 'Mutual Funds', to: '/mutual-funds' },
          { label: scheme ? scheme.subCategory : schemeCode },
        ]}
      />

      {isLoading ? (
        <div className="space-y-4">
          <TableSkeleton rows={3} />
          <div className="h-72 animate-pulse rounded-xl border border-border-warm bg-surface" />
        </div>
      ) : isError && isNotFound ? (
        <EmptyState
          title="Mutual fund scheme not found"
          description={
            error instanceof Error
              ? error.message
              : `No scheme matches AMFI code "${schemeCode}". Check the code or browse the live directory.`
          }
          action={
            <Link to="/mutual-funds">
              <Button variant="secondary" size="sm">
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Back to Mutual Funds</span>
              </Button>
            </Link>
          }
        />
      ) : isError || !scheme ? (
        <ErrorState
          message={
            error instanceof Error
              ? error.message
              : 'Could not load scheme details from AMFI / MFapi.'
          }
          onRetry={() => {
            void refetch();
          }}
        />
      ) : (
        <div className="space-y-6">
          <SectionHeading
            as="h1"
            eyebrow={`${scheme.fundHouse} · ${scheme.assetClass} · ${scheme.plan} · ${scheme.option}`}
            title={scheme.fullName}
            description={`AMFI Scheme Code ${scheme.schemeCode} · ${scheme.schemeCategory} · ${scheme.schemeType}`}
            action={
              <div className="flex flex-wrap items-center gap-2">
                <Link to="/mutual-funds">
                  <Button variant="ghost" size="sm">
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Directory</span>
                  </Button>
                </Link>
                <Link to="/research/compare">
                  <Button variant="secondary" size="sm">
                    Compare Funds
                  </Button>
                </Link>
              </div>
            }
          />

          {navStaleNotice ? (
            <div className="flex items-start gap-2.5 rounded-lg border border-gold/40 bg-gold/10 px-4 py-3 text-xs text-ink">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-gold-ink" aria-hidden="true" />
              <p>
                Latest reported NAV date is{' '}
                <span className="font-semibold">{formatDisplayDate(scheme.latestNavDate)}</span>, which is more than 7 days old. This scheme may be closed-ended, merged, or thinly updated in the public AMFI/MFapi feed.
              </p>
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <FinancialMetricCard
              label="Latest NAV"
              value={scheme.latestNav !== null ? formatNav(scheme.latestNav) : 'N.A.'}
              subtitle={
                scheme.latestNavDate
                  ? `As of ${formatDisplayDate(scheme.latestNavDate)}`
                  : 'NAV date unavailable'
              }
            />
            <FinancialMetricCard
              label="1-Year Return"
              value={
                oneYear?.cagrPct !== null && oneYear?.cagrPct !== undefined
                  ? formatPercent(oneYear.cagrPct, { signed: true })
                  : oneYear?.absoluteReturnPct !== null && oneYear?.absoluteReturnPct !== undefined
                    ? formatPercent(oneYear.absoluteReturnPct, { signed: true })
                    : 'N/A'
              }
              subtitle={
                oneYear?.startDate
                  ? `Since ${formatDisplayDate(oneYear.startDate)}`
                  : 'Insufficient 1Y history'
              }
              tone={
                (oneYear?.cagrPct ?? oneYear?.absoluteReturnPct ?? 0) > 0
                  ? 'positive'
                  : (oneYear?.cagrPct ?? oneYear?.absoluteReturnPct ?? 0) < 0
                    ? 'negative'
                    : 'default'
              }
            />
            <FinancialMetricCard
              label="3Y / 5Y CAGR"
              value={
                threeYear?.cagrPct !== null && threeYear?.cagrPct !== undefined
                  ? formatPercent(threeYear.cagrPct, { signed: true })
                  : 'N/A'
              }
              subtitle={
                fiveYear?.cagrPct !== null && fiveYear?.cagrPct !== undefined
                  ? `5Y CAGR: ${formatPercent(fiveYear.cagrPct, { signed: true })}`
                  : 'Insufficient 5Y history'
              }
              tone={
                threeYear?.cagrPct === null || threeYear?.cagrPct === undefined
                  ? 'default'
                  : threeYear.cagrPct >= 0
                    ? 'positive'
                    : 'negative'
              }
            />
            <FinancialMetricCard
              label="Max Drawdown"
              value={
                riskSummary.maxDrawdownPct !== null
                  ? formatPercent(riskSummary.maxDrawdownPct)
                  : 'N/A'
              }
              subtitle={
                riskSummary.annualizedVolatilityPct !== null
                  ? `Ann. Volatility: ${formatPercent(riskSummary.annualizedVolatilityPct)}`
                  : 'Derived from daily NAV'
              }
            />
          </div>

          <Tabs
            variant="underline"
            ariaLabel="Scheme detail sections"
            value={activeTab}
            onChange={setActiveTab}
            options={[
              { value: 'overview', label: 'Overview & NAV' },
              { value: 'returns', label: 'Returns & Backtest' },
              { value: 'risk', label: 'Risk Metrics' },
            ]}
          />

          {activeTab === 'overview' ? (
            <div className="space-y-6">
              <SchemeNavChart
                key={scheme.schemeCode}
                points={points}
                schemeName={scheme.fullName}
                source={data?.source || 'AMFI / MFapi.in'}
              />

              {/* Scheme Metadata Grid */}
              <div className="rounded-xl border border-border-warm bg-surface p-5 sm:p-6 space-y-4">
                <h2 className="text-base font-semibold text-ink">Investment &amp; Scheme Details</h2>
                <dl className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3 text-sm">
                  <div className="border-b border-border-warm pb-3">
                    <dt className="text-xs text-muted">Fund House (AMC)</dt>
                    <dd className="mt-0.5 font-medium text-ink">{scheme.fundHouse}</dd>
                  </div>
                  <div className="border-b border-border-warm pb-3">
                    <dt className="text-xs text-muted">Category / Subcategory</dt>
                    <dd className="mt-0.5 font-medium text-ink">{scheme.schemeCategory}</dd>
                  </div>
                  <div className="border-b border-border-warm pb-3">
                    <dt className="text-xs text-muted">Scheme Type</dt>
                    <dd className="mt-0.5 font-medium text-ink">{scheme.schemeType}</dd>
                  </div>
                  <div className="border-b border-border-warm pb-3">
                    <dt className="text-xs text-muted">Plan / Option</dt>
                    <dd className="mt-0.5 font-medium text-ink">
                      {scheme.plan} · {scheme.option}
                    </dd>
                  </div>
                  <div className="border-b border-border-warm pb-3">
                    <dt className="text-xs text-muted">ISIN (Growth / Payout)</dt>
                    <dd className="mt-0.5 font-mono text-xs text-ink">
                      {scheme.isinGrowth ?? 'Not Available'}
                    </dd>
                  </div>
                  <div className="border-b border-border-warm pb-3">
                    <dt className="text-xs text-muted">ISIN (IDCW Reinvestment)</dt>
                    <dd className="mt-0.5 font-mono text-xs text-ink">
                      {scheme.isinDivReinvestment ?? 'Not Available'}
                    </dd>
                  </div>
                  <div className="border-b border-border-warm pb-3 sm:border-b-0 sm:pb-0">
                    <dt className="text-xs text-muted">History Available From</dt>
                    <dd className="mt-0.5 font-medium text-ink tabular-nums">
                      {data?.inceptionDate ? formatDisplayDate(data.inceptionDate) : 'Unavailable'}
                    </dd>
                  </div>
                  <div className="border-b border-border-warm pb-3 sm:border-b-0 sm:pb-0">
                    <dt className="text-xs text-muted">NAV Observations</dt>
                    <dd className="mt-0.5 font-medium text-ink tabular-nums">
                      {points.length.toLocaleString('en-IN')} daily records
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">AUM / Expense Ratio / Benchmark</dt>
                    <dd className="mt-0.5 text-xs text-gold-ink font-medium">
                      Not Available
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Related Schemes quick strip */}
              {data && data.relatedSchemes.length > 0 ? (
                <div className="rounded-xl border border-border-warm bg-surface p-5 sm:p-6 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-base font-semibold text-ink">
                      Sibling Plans &amp; Peers
                    </h2>
                  </div>
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                    {data.relatedSchemes.slice(0, 3).map((peer) => (
                      <Link
                        key={peer.schemeCode}
                        to={`/mutual-funds/${peer.schemeCode}`}
                        className="group flex items-center justify-between gap-3 rounded-lg border border-border-warm bg-cream-subtle px-4 py-3 hover:border-forest/40 hover:bg-surface transition-colors"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-ink group-hover:text-forest transition-colors">
                            {peer.fullName}
                          </p>
                          <p className="mt-0.5 text-[11px] text-muted">
                            {peer.plan} · {peer.option} ·{' '}
                            {peer.latestNav !== null ? formatNav(peer.latestNav) : 'N.A.'}
                          </p>
                        </div>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-forest" aria-hidden="true" />
                      </Link>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          ) : activeTab === 'returns' ? (
            <SchemeReturnsTab
              key={scheme.schemeCode}
              points={points}
              source={data?.source || 'AMFI / MFapi.in'}
            />
          ) : (
            <SchemeRiskTab points={points} source={data?.source || 'AMFI / MFapi.in'} />
          )}

          {/* Disclosures & Provenance Footer */}
          <footer className="rounded-xl border border-border-warm bg-cream-subtle p-4 sm:p-5 text-[11px] leading-relaxed text-muted space-y-1.5">
            <p className="font-semibold text-ink">Disclosures &amp; Data Provenance</p>
            <p>
              Sources: {data?.source || 'AMFI NAVAll.txt + MFapi.in'}
              {data?.latestDate ? ` · Latest NAV as of ${formatDisplayDate(data.latestDate)}` : ''}
              {data?.droppedRows ? ` · ${data.droppedRows} malformed upstream row(s) excluded` : ''}
              {data?.isStale ? ' · Serving cached snapshot while upstream refreshes' : ''}.
            </p>
            <p>
              Mutual fund investments are subject to market risks, read all scheme related documents carefully. Historical returns and backtests are for educational research only and do not constitute investment advice.
            </p>
          </footer>
        </div>
      )}
    </PageContainer>
  );
}
