import { useQuery } from '@tanstack/react-query';

import { apiService } from '../services/api';
import { useStore } from '../store/useStore';
import { usePreviousWindow } from './usePreviousWindow';
import { useScopedGeo } from './useScopedGeo';

/** Headline aggregates for the current filters, or for the open country when `scoped`. */
export function usePulse(themeCategory: string | null, scoped = false) {
  const { dateRange, dateWindowReady, eventRootCodes, geoFilter: filter } = useStore();
  const scope = useScopedGeo();
  const geoFilter = scoped ? scope : filter;
  return useQuery({
    queryKey: ['global-pulse', dateRange[0], dateRange[1], eventRootCodes, geoFilter, themeCategory],
    queryFn: () => apiService.getGlobalPulse(dateRange[0], dateRange[1], eventRootCodes, geoFilter, themeCategory),
    enabled: dateWindowReady,
    staleTime: 60_000,
    refetchInterval: 60_000,
    retry: 1,
  });
}

/** The same aggregates for the window before, for comparison. */
export function usePreviousPulse(themeCategory: string | null) {
  const { dateWindowReady, eventRootCodes } = useStore();
  const geoFilter = useScopedGeo();
  const { range, days } = usePreviousWindow();
  const query = useQuery({
    queryKey: ['global-pulse', range?.[0], range?.[1], eventRootCodes, geoFilter, themeCategory],
    queryFn: () => apiService.getGlobalPulse(range![0], range![1], eventRootCodes, geoFilter, themeCategory),
    enabled: dateWindowReady && !!range,
    staleTime: 1000 * 60 * 30,
    retry: 1,
  });
  return { previous: range ? query.data : undefined, days };
}
