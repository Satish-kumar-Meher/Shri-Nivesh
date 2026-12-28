import type { DirectoryQueryParams } from '@/types';

export const queryKeys = {
  mutualFunds: {
    all: ['mutual-funds'] as const,
    directory: (filters: DirectoryQueryParams) =>
      ['mutual-funds', 'directory', filters] as const,
    search: (q: string, limit = 10) => ['mutual-funds', 'search', q, limit] as const,
    detail: (schemeCode: string) => ['mutual-funds', 'detail', schemeCode] as const,
    latest: (schemeCode: string) => ['mutual-funds', 'latest', schemeCode] as const,
  },
  news: {
    all: ['news'] as const,
    feed: (feedType: 'all' | 'financial' | 'mutual-fund', limit = 6) =>
      ['news', 'feed', feedType, limit] as const,
  },
} as const;

