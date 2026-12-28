import { fetchBatchSchemeMetrics, MfApiError } from '@/services/mfApiService';
import type { SchemeMetricsSummary } from '@/types';
import type {
  FundHouseCategoryAllocationItem,
  FundHouseCategoryKey,
  FundHouseDetailResponse,
  FundHouseDirectoryResponse,
  FundHouseOfficialLinks,
  FundHousePeerResponse,
  FundHousePlanFilter,
  FundHouseSchemeRow,
  FundHouseSummaryStats,
} from '@/types/fundHouse';

async function fetchJson<T>(url: string, timeoutMs = 45000): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!response.ok) {
      let message = `Request failed (${response.status}).`;
      try {
        const body = (await response.json()) as { error?: unknown };
        if (typeof body?.error === 'string' && body.error.trim()) {
          message = body.error;
        }
      } catch {
        // Keep generic message
      }
      throw new MfApiError(message, response.status);
    }
    return (await response.json()) as T;
  } catch (error) {
    if (error instanceof MfApiError) throw error;
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new MfApiError('Request timed out. Please try again.', 408);
    }
    throw new MfApiError('Unable to reach ShriNivesh fund house service.', 503);
  } finally {
    window.clearTimeout(timer);
  }
}

export function getFundHouses(includeClosedEnded = false): Promise<FundHouseDirectoryResponse> {
  const qs = includeClosedEnded ? '?includeClosedEnded=1' : '';
  return fetchJson<FundHouseDirectoryResponse>(`/api/fund-houses${qs}`, 20000);
}

export function getFundHouseDetails(
  amcId: string,
  includeClosedEnded = false
): Promise<FundHouseDetailResponse> {
  const qs = includeClosedEnded ? '?includeClosedEnded=1' : '';
  return fetchJson<FundHouseDetailResponse>(
    `/api/fund-houses/${encodeURIComponent(amcId.trim())}${qs}`,
    20000
  );
}

export function getFundHousePeers(
  amcId: string,
  planType: FundHousePlanFilter
): Promise<FundHousePeerResponse> {
  return fetchJson<FundHousePeerResponse>(
    `/api/fund-houses/${encodeURIComponent(amcId.trim())}/peers?plan=${planType}`,
    90000
  );
}

export async function getFundHouseSchemes(
  amcId: string,
  filters?: { category?: FundHouseCategoryKey | 'All'; query?: string }
): Promise<FundHouseSchemeRow[]> {
  const detail = await getFundHouseDetails(amcId);
  const q = filters?.query?.trim().toLowerCase() ?? '';
  return detail.schemes.filter((s) => {
    if (filters?.category && filters.category !== 'All' && s.category !== filters.category) {
      return false;
    }
    if (q && !`${s.schemeName} ${s.subCategory} ${s.category}`.toLowerCase().includes(q)) {
      return false;
    }
    return true;
  });
}

export async function getFundHouseAUMSummary(amcId: string): Promise<FundHouseSummaryStats> {
  const detail = await getFundHouseDetails(amcId);
  return detail.summary;
}

export async function getFundHouseCategoryAllocation(
  amcId: string
): Promise<FundHouseCategoryAllocationItem[]> {
  const detail = await getFundHouseDetails(amcId);
  return detail.categoryAllocation;
}

/**
 * Fetches live trailing NAV returns & risk metrics in chunks of 20 scheme codes
 * using ShriNivesh's cached /api/mf/metrics endpoint.
 */
export async function getFundHousePerformance(
  schemeCodes: string[],
  signal?: { cancelled: boolean }
): Promise<Record<string, SchemeMetricsSummary>> {
  const unique = Array.from(new Set(schemeCodes.filter((c) => /^\d{4,8}$/.test(c))));
  const aggregated: Record<string, SchemeMetricsSummary> = {};
  const CHUNK_SIZE = 20;

  for (let i = 0; i < unique.length; i += CHUNK_SIZE) {
    if (signal?.cancelled) break;
    const chunk = unique.slice(i, i + CHUNK_SIZE);
    try {
      const res = await fetchBatchSchemeMetrics(chunk);
      Object.assign(aggregated, res.metrics);
    } catch {
      // Leave failed chunk entries absent so UI displays "—" honestly
    }
  }

  return aggregated;
}

export async function getFundHouseOfficialLinks(amcId: string): Promise<FundHouseOfficialLinks | null> {
  const detail = await getFundHouseDetails(amcId);
  return detail.officialLinks;
}
