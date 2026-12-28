import type { NewsFeedResponse } from '@/types';

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url, {
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    throw new Error(`Request failed with HTTP ${response.status}`);
  }
  return (await response.json()) as T;
}

export async function fetchMutualFundNews(limit = 30): Promise<NewsFeedResponse> {
  return fetchJson<NewsFeedResponse>(`/api/news/mutual-funds?limit=${encodeURIComponent(String(limit))}`);
}

export async function fetchFinancialNews(limit = 30): Promise<NewsFeedResponse> {
  return fetchJson<NewsFeedResponse>(`/api/news/financial?limit=${encodeURIComponent(String(limit))}`);
}

export async function fetchCombinedNews(limit = 40): Promise<NewsFeedResponse> {
  return fetchJson<NewsFeedResponse>(`/api/news/all?limit=${encodeURIComponent(String(limit))}`);
}
