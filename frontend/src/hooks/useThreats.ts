import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';

import { apiService } from '../services/api';
import { useStore } from '../store/useStore';

/** The API scores the 50 busiest countries; everything that needs a score shares this. */
const LIMIT = 50;

export function useThreats() {
  const { dateRange, dateWindowReady, geoFilter } = useStore();
  const query = useQuery({
    queryKey: ['top-threat-countries', dateRange[0], dateRange[1], geoFilter],
    queryFn: () => apiService.getTopThreatCountries(LIMIT, dateRange[0], dateRange[1], geoFilter),
    enabled: dateWindowReady,
    staleTime: 120_000,
    refetchInterval: 120_000,
    retry: 1,
  });
  const threats = query.data?.data;
  const byCode = useMemo(() => new Map((threats ?? []).map((entry) => [entry.country_code, entry])), [threats]);
  return { threats, byCode, isError: query.isError };
}

/** Week-over-week changes for the 20 busiest countries. */
export function useDeltas() {
  const query = useQuery({
    queryKey: ['analytics-deltas'],
    queryFn: () => apiService.getDeltas(),
    staleTime: 3600_000,
    refetchInterval: 3600_000,
  });
  return query.data?.data;
}
