import { useQuery } from '@tanstack/react-query';

import { apiService } from '../services/api';
import { useStore } from '../store/useStore';

export function useDailyTrend(themeCategory: string | null) {
  const { dateRange, dateWindowReady, eventRootCodes, geoFilter } = useStore();
  return useQuery({
    queryKey: ['daily-trend', dateRange, eventRootCodes, geoFilter, themeCategory],
    queryFn: () => apiService.getDailyTrend(dateRange[0], dateRange[1], eventRootCodes, geoFilter, themeCategory),
    enabled: dateWindowReady,
    staleTime: 60_000,
  });
}
