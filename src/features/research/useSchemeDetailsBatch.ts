import { useQueries } from '@tanstack/react-query';
import { queryKeys } from '@/api/queryKeys';
import { fetchMfSchemeDetail } from '@/services/mfApiService';
import type { SchemeDetailResponse } from '@/types';

export const RESEARCH_SERIES_COLORS = ['#193d35', '#d99a55', '#4c7a6f', '#9e3f3b'] as const;

export const POPULAR_RESEARCH_PRESETS: { schemeCode: string; label: string }[] = [
  { schemeCode: '122639', label: 'Parag Parikh Flexi Cap' },
  { schemeCode: '120503', label: 'Axis ELSS Tax Saver' },
  { schemeCode: '125497', label: 'SBI Small Cap' },
  { schemeCode: '120716', label: 'UTI Nifty 50 Index' },
];

export function useSchemeDetailsBatch(schemeCodes: string[]) {
  const uniqueCodes = Array.from(new Set(schemeCodes.filter((c) => /^\d{4,8}$/.test(c))));

  const queries = useQueries({
    queries: uniqueCodes.map((code) => ({
      queryKey: queryKeys.mutualFunds.detail(code),
      queryFn: () => fetchMfSchemeDetail(code),
      staleTime: 30 * 60 * 1000,
      retry: 1,
    })),
  });

  const details: SchemeDetailResponse[] = [];
  const failedCodes: string[] = [];
  let isLoading = false;

  queries.forEach((q, idx) => {
    if (q.isLoading) isLoading = true;
    if (q.isError) failedCodes.push(uniqueCodes[idx]);
    if (q.data) details.push(q.data);
  });

  return { details, isLoading, failedCodes, queries };
}
