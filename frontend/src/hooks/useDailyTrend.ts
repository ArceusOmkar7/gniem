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

/** Events per day in one country, whatever the country filter says. */
export function useCountryTrend(countryCode: string | null | undefined) {
  const { dateRange, eventRootCodes } = useStore();
  const { data } = useQuery({
    queryKey: ['country-trend', countryCode, dateRange, eventRootCodes],
    queryFn: () =>
      apiService.getDailyTrend(dateRange[0], dateRange[1], eventRootCodes, {
        countryCode: countryCode!,
        stateName: null,
        cityName: null,
      }),
    enabled: !!countryCode,
    staleTime: 1000 * 60 * 5,
  });
  return data?.data ?? [];
}
