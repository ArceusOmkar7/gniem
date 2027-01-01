import { useQueries } from '@tanstack/react-query';

import { apiService } from '../services/api';
import { useStore } from '../store/useStore';
import { useScopedGeo } from './useScopedGeo';
import { useUnusualFilter } from './useUnusualFilter';

type Day = { date: string; total: number; conflict: number };

/**
 * Events and conflict events per day, for the selected range unless another is
 * given. The API takes one country at a time, so several are added up here.
 */
export function useDailyTrend(themeCategory: string | null, range?: [string, string] | null) {
  const { dateRange, dateWindowReady, eventRootCodes } = useStore();
  const geo = useScopedGeo();
  const unusual = useUnusualFilter();
  const days = range === undefined ? dateRange : range;
  const places = unusual ? unusual.map(({ code }) => ({ countryCode: code, stateName: null, cityName: null })) : [geo];

  return useQueries({
    queries: places.map((place) => ({
      queryKey: ['daily-trend', days, eventRootCodes, place, themeCategory],
      queryFn: () => apiService.getDailyTrend(days![0], days![1], eventRootCodes, place, themeCategory),
      enabled: dateWindowReady && !!days,
      staleTime: 60_000,
    })),
    combine: (results) => {
      const loaded = results.every((result) => result.data);
      if (!loaded) return { data: undefined, isError: results.some((result) => result.isError) };
      if (results.length === 1) return { data: results[0].data, isError: false };
      const byDay = new Map<string, Day>();
      for (const day of results.flatMap((result) => (result.data?.data ?? []) as Day[])) {
        const sum = byDay.get(day.date) ?? { date: day.date, total: 0, conflict: 0 };
        byDay.set(day.date, { ...sum, total: sum.total + day.total, conflict: sum.conflict + day.conflict });
      }
      const data = [...byDay.values()].sort((a, b) => a.date.localeCompare(b.date));
      return { data: { count: data.length, data }, isError: false };
    },
  });
}
