import { useQuery } from '@tanstack/react-query';
import { ExternalLink, Info } from 'lucide-react';
import {
  Breadcrumb,
  ErrorState,
  FinancialMetricCard,
  PageContainer,
  SectionHeading,
} from '@/components/ui';
import type { DataFreshnessStatus } from '@/types/mfDataSchema';
import { formatArticleDateTime, formatDisplayDate } from '@/utils/date';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';

interface DataSourceRecord {
  id: string;
  name: string;
  tier: string;
  baseUrl: string;
  verificationStatus: string;
  refreshCadence: string;
  capabilities: string[];
  missingCapabilities: string[];
  termsAndRobotsNote: string;
  lastSyncedAt: string | null;
  latestDataDate: string | null;
  freshness: DataFreshnessStatus;
  recordCount: number | null;
  attributionText: string;
}

interface DataSourcesResponse {
  sources: DataSourceRecord[];
  generatedAt?: string;
}

async function fetchDataSources(): Promise<DataSourcesResponse> {
  const res = await fetch('/api/data/sources');
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return res.json() as Promise<DataSourcesResponse>;
}

function freshnessLabel(
  status: DataFreshnessStatus,
  verificationStatus?: string
): { text: string; className: string } {
  switch (status) {
    case 'fresh':
      return { text: 'Fresh', className: 'text-forest bg-forest/10' };
    case 'aging':
      return { text: 'Aging', className: 'text-gold-deep bg-gold/15' };
    case 'stale':
      return { text: 'Stale', className: 'text-negative bg-negative/10' };
    default:
      if (verificationStatus === 'live_verified') {
        return { text: 'On-demand cache', className: 'text-forest bg-forest/10' };
      }
      return { text: 'On demand', className: 'text-muted-strong bg-cream' };
  }
}

function verificationText(status: string): string {
  switch (status) {
    case 'live_verified':
      return 'Live & Verified';
    case 'partial_portal':
      return 'Official Reference Portal';
    case 'optional_key':
      return 'Optional Server Key';
    default:
      return 'Official Public Feed';
  }
}

export function DataSourcesPage() {
  useDocumentTitle(
    'Data Sources — ShriNivesh',
    'Verified AMFI NAVAll, MFapi.in historical NAV series, and news feeds powering ShriNivesh mutual fund research.'
  );

  const sourcesQuery = useQuery({
    queryKey: ['data-sources'],
    queryFn: fetchDataSources,
    staleTime: 60_000,
  });

  const sources = sourcesQuery.data?.sources ?? [];
  const liveCount = sources.filter((s) => s.verificationStatus === 'live_verified').length;
  const navSource = sources.find((s) => s.id === 'amfi_navall');

  return (
    <PageContainer className="py-6 sm:py-8 lg:py-10 space-y-6">
      <Breadcrumb items={[{ label: 'Home', to: '/' }, { label: 'Data Sources' }]} />

      <SectionHeading
        as="h1"
        eyebrow="Verified Data Architecture"
        title="Data sources"
        description="ShriNivesh builds its research tools strictly on live official AMFI NAV feeds, MFapi.in historical NAV series, and attributed financial news publishers."
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <FinancialMetricCard
          label="Registered Sources"
          value={sourcesQuery.isLoading ? '—' : String(sources.length)}
          subtitle="Public feeds & news proxies"
        />
        <FinancialMetricCard
          label="Live & Verified"
          value={sourcesQuery.isLoading ? '—' : String(liveCount)}
          subtitle="Active server-cached feeds"
        />
        <FinancialMetricCard
          label="Latest NAV Date"
          value={navSource?.latestDataDate ? formatDisplayDate(navSource.latestDataDate) : 'On demand'}
          subtitle="Source: AMFI NAVAll.txt"
        />
      </div>

      <div className="space-y-4">
        {sourcesQuery.isLoading ? (
          <div className="rounded-xl border border-border-warm bg-surface p-8 text-center text-sm text-muted">
            Loading source registry...
          </div>
        ) : sourcesQuery.isError ? (
          <ErrorState
            title="Unable to load data source registry"
            message="Please verify the ShriNivesh backend server is running and try again."
            onRetry={() => sourcesQuery.refetch()}
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {sources.map((src) => {
              const badge = freshnessLabel(src.freshness, src.verificationStatus);
              return (
                <article
                  key={src.id}
                  className="rounded-xl border border-border-warm bg-surface p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h2 className="text-base font-semibold text-ink">{src.name}</h2>
                        <p className="text-xs text-muted">{src.tier.replace(/_/g, ' ')}</p>
                      </div>
                      <span className={`inline-flex items-center rounded px-2 py-0.5 text-xs font-medium ${badge.className}`}>
                        {badge.text}
                      </span>
                    </div>

                    <p className="text-xs leading-relaxed text-muted-strong">{src.attributionText}</p>

                    <dl className="grid grid-cols-2 gap-x-4 gap-y-2 pt-2 border-t border-border-warm/60 text-xs">
                      <div>
                        <dt className="text-muted">Status</dt>
                        <dd className="font-medium text-ink">{verificationText(src.verificationStatus)}</dd>
                      </div>
                      <div>
                        <dt className="text-muted">Refresh Cadence</dt>
                        <dd className="font-medium text-ink">{src.refreshCadence}</dd>
                      </div>
                      <div>
                        <dt className="text-muted">Latest Data Date</dt>
                        <dd className="font-medium text-ink">
                          {src.latestDataDate ? formatDisplayDate(src.latestDataDate) : 'On demand'}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted">Last Synced</dt>
                        <dd className="font-medium text-ink">
                          {src.lastSyncedAt ? formatArticleDateTime(src.lastSyncedAt) : 'On demand'}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-border-warm/60 text-xs">
                    <div className="flex flex-wrap gap-1.5">
                      {src.capabilities.slice(0, 3).map((cap) => (
                        <span key={cap} className="rounded bg-cream px-2 py-0.5 text-muted-strong">
                          {cap}
                        </span>
                      ))}
                    </div>
                    <a
                      href={src.baseUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-forest hover:underline shrink-0"
                    >
                      Official source <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <div className="rounded-xl border border-border-warm bg-cream/60 p-4 text-xs text-muted-strong flex items-start gap-2.5">
          <Info className="h-4 w-4 text-forest shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            AMFI NAVAll.txt and MFapi.in supply daily NAVs, scheme codes, and historical NAV series only. They do not publish scheme AUM, expense ratios, or benchmark TRI series.
          </p>
        </div>
      </div>
    </PageContainer>
  );
}
