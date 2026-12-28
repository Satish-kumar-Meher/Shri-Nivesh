import type {
  DirectoryQueryParams,
  DirectoryResponse,
  SchemeDetailResponse,
  SchemeLatestResponse,
  SchemeSearchResponse,
} from '@/types';

export class MfApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'MfApiError';
    this.status = status;
  }
}

async function fetchJson<T>(url: string, timeoutMs = 15000): Promise<T> {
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
    throw new MfApiError('Unable to reach ShriNivesh mutual fund data service.', 503);
  } finally {
    window.clearTimeout(timer);
  }
}

export function fetchMfDirectory(params: DirectoryQueryParams): Promise<DirectoryResponse> {
  const sp = new URLSearchParams();
  if (params.q?.trim()) sp.set('q', params.q.trim());
  if (params.fundHouse && params.fundHouse !== 'All') sp.set('fundHouse', params.fundHouse);
  if (params.assetClass && params.assetClass !== 'All') sp.set('assetClass', params.assetClass);
  if (params.category && params.category !== 'All') sp.set('category', params.category);
  if (params.subCategory && params.subCategory !== 'All') sp.set('subCategory', params.subCategory);
  if (params.plan && params.plan !== 'All') sp.set('plan', params.plan);
  if (params.option && params.option !== 'All') sp.set('option', params.option);
  if (params.sortBy) sp.set('sortBy', params.sortBy);
  if (params.dir) sp.set('dir', params.dir);
  if (params.page) sp.set('page', String(params.page));
  if (params.pageSize) sp.set('pageSize', String(params.pageSize));

  const qs = sp.toString();
  return fetchJson<DirectoryResponse>(`/api/mf/directory${qs ? `?${qs}` : ''}`);
}

export function searchMfSchemes(q: string, limit = 10): Promise<SchemeSearchResponse> {
  const sp = new URLSearchParams();
  if (q.trim()) sp.set('q', q.trim());
  sp.set('limit', String(limit));
  return fetchJson<SchemeSearchResponse>(`/api/mf/search?${sp.toString()}`, 10000);
}

export function fetchMfSchemeDetail(schemeCode: string): Promise<SchemeDetailResponse> {
  return fetchJson<SchemeDetailResponse>(`/api/mf/${encodeURIComponent(schemeCode.trim())}`, 18000);
}

export function fetchMfSchemeLatest(schemeCode: string): Promise<SchemeLatestResponse> {
  return fetchJson<SchemeLatestResponse>(
    `/api/mf/${encodeURIComponent(schemeCode.trim())}/latest`,
    12000
  );
}

export async function fetchBatchSchemeMetrics(
  schemeCodes: string[]
): Promise<import('@/types').BatchMetricsResponse> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 30000);
  try {
    const response = await fetch('/api/mf/metrics', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ schemeCodes }),
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new MfApiError('Unable to compute historical screener metrics right now.', response.status);
    }
    return (await response.json()) as import('@/types').BatchMetricsResponse;
  } finally {
    window.clearTimeout(timer);
  }
}

