import { useQuery } from '@tanstack/react-query';

import { apiService } from '../services/api';
import { useStore } from '../store/useStore';
import { useScopedGeo } from './useScopedGeo';
import { daysInRange, shiftDate } from '../lib/format';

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

/**
 * The same aggregates for the equally long window just before this one.
 * Only asked for when that window is still in recent local data, so a comparison
 * never triggers a billed BigQuery scan.
 */
export function usePreviousPulse(themeCategory: string | null) {
  const { dateRange, dateWindowReady, eventRootCodes } = useStore();
  const geoFilter = useScopedGeo();
  const health = useQuery({ queryKey: ['health'], queryFn: apiService.getHealth, staleTime: 60_000 });

  const days = daysInRange(dateRange[0], dateRange[1]);
  const start = shiftDate(dateRange[0], -days);
  const end = shiftDate(dateRange[0], -1);

  const tier = health.data?.hot_tier;
  const lastDay = tier?.last_updated_at?.slice(0, 10);
  const firstDay = lastDay && tier ? shiftDate(lastDay, 1 - tier.coverage_days) : null;
  const isLocal = !!firstDay && start >= firstDay;

  const query = useQuery({
    queryKey: ['global-pulse', start, end, eventRootCodes, geoFilter, themeCategory],
    queryFn: () => apiService.getGlobalPulse(start, end, eventRootCodes, geoFilter, themeCategory),
    enabled: dateWindowReady && isLocal,
    staleTime: 1000 * 60 * 30,
    retry: 1,
  });
  return { previous: isLocal ? query.data : undefined, days };
}
