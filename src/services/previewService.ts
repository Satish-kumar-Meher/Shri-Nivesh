import { NEWS_FIXTURE_PREVIEW, SCHEME_DIRECTORY_FIXTURES } from '@/constants/fixtures';
import type { NewsFixtureItem, SchemeFixture } from '@/types';

export interface SchemeDirectoryFilters {
  q?: string;
  plan?: string;
  option?: string;
  assetClass?: string;
}

/**
 * Phase 1 preview service layer backed strictly by explicitly labeled fixtures.
 * Replaced in Phase 3 by `/api/mf/*` (AMFI + MFapi) without changing UI callers.
 */
export async function fetchSchemeDirectoryPreview(
  filters: SchemeDirectoryFilters
): Promise<{ items: SchemeFixture[]; isFixture: true }> {
  const query = (filters.q ?? '').trim().toLowerCase();
  const plan = filters.plan ?? 'All';
  const option = filters.option ?? 'All';
  const assetClass = filters.assetClass ?? 'All';

  const items = SCHEME_DIRECTORY_FIXTURES.filter((scheme) => {
    const matchesQuery =
      !query ||
      scheme.schemeName.toLowerCase().includes(query) ||
      scheme.fundHouse.toLowerCase().includes(query) ||
      scheme.category.toLowerCase().includes(query) ||
      scheme.schemeCode.includes(query);
    const matchesPlan = plan === 'All' || scheme.plan === plan;
    const matchesOption = option === 'All' || scheme.option === option;
    const matchesAsset = assetClass === 'All' || scheme.assetClass === assetClass;

    return matchesQuery && matchesPlan && matchesOption && matchesAsset;
  });

  return { items, isFixture: true };
}

export async function fetchSchemeDetailPreview(
  schemeCode: string
): Promise<{ scheme: SchemeFixture | null; isFixture: true }> {
  const scheme = SCHEME_DIRECTORY_FIXTURES.find((item) => item.schemeCode === schemeCode) ?? null;
  return { scheme, isFixture: true };
}

export async function fetchNewsPreview(
  feedType: 'all' | 'financial' | 'mutual-fund'
): Promise<{ items: NewsFixtureItem[]; isFixture: true }> {
  const items =
    feedType === 'all'
      ? NEWS_FIXTURE_PREVIEW
      : NEWS_FIXTURE_PREVIEW.filter((item) => item.feedType === feedType);

  return { items, isFixture: true };
}
