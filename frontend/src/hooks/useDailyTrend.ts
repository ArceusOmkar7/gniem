import { useQuery } from '@tanstack/react-query';

import { apiService } from '../services/api';
import { useStore } from '../store/useStore';
import { useScopedGeo } from './useScopedGeo';

/** Events and conflict events per day, for the selected range unless another is given. */
export function useDailyTrend(themeCategory: string | null, range?: [string, string] | null) {
  const { dateRange, dateWindowReady, eventRootCodes } = useStore();
  const geo = useScopedGeo();
  const days = range === undefined ? dateRange : range;
  return useQuery({
    queryKey: ['daily-trend', days, eventRootCodes, geo, themeCategory],
    queryFn: () => apiService.getDailyTrend(days![0], days![1], eventRootCodes, geo, themeCategory),
    enabled: dateWindowReady && !!days,
    staleTime: 60_000,
  });
}
