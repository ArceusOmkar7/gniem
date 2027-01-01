import { useQuery } from '@tanstack/react-query';

import { apiService } from '../services/api';
import { useStore } from '../store/useStore';
import { usePreviousWindow } from './usePreviousWindow';
import { useScopedGeo } from './useScopedGeo';

export type EntityKind = 'people' | 'organizations' | 'cities';
const FETCHERS = {
  people: apiService.getTopPeople,
  organizations: apiService.getTopOrganizations,
  cities: apiService.getTopCities,
};
/** Rows in each ranking on the Coverage view. */
export const COVERAGE_ROWS = 9;

export function useTopEntities(kind: EntityKind, themeCategory: string | null) {
  const { dateRange, dateWindowReady, eventRootCodes } = useStore();
  const geo = useScopedGeo();
  return useQuery({
    queryKey: ['top-entities', kind, dateRange, eventRootCodes, geo, themeCategory],
    queryFn: () => FETCHERS[kind](dateRange[0], dateRange[1], eventRootCodes, geo, themeCategory, COVERAGE_ROWS),
    enabled: dateWindowReady,
    staleTime: 60_000,
  });
}

export function useTopSources(themeCategory: string | null) {
  const { dateRange, dateWindowReady, eventRootCodes } = useStore();
  const geo = useScopedGeo();
  return useQuery({
    queryKey: ['top-sources', dateRange, eventRootCodes, geo, themeCategory],
    queryFn: () => apiService.getTopSources(dateRange[0], dateRange[1], eventRootCodes, geo, themeCategory, COVERAGE_ROWS),
    enabled: dateWindowReady,
    staleTime: 60_000,
  });
}

/** Previous counts are looked up in a longer list, so a newcomer's old rank is usually found. */
const LOOKBACK_ROWS = 60;

/** Share of change per name against the window before; null when it wasn't listed then. */
export function useCoverageChange(kind: EntityKind | 'sources', themeCategory: string | null) {
  const { dateWindowReady, eventRootCodes } = useStore();
  const geo = useScopedGeo();
  const { range } = usePreviousWindow();
  const { data } = useQuery({
    queryKey: ['coverage-before', kind, range, eventRootCodes, geo, themeCategory],
    queryFn: () =>
      (kind === 'sources' ? apiService.getTopSources : FETCHERS[kind])(
        range![0],
        range![1],
        eventRootCodes,
        geo,
        themeCategory,
        LOOKBACK_ROWS
      ),
    enabled: dateWindowReady && !!range,
    staleTime: 1000 * 60 * 30,
  });
  return (name: string, count: number) => {
    if (!data) return undefined;
    const before = data.data.find((item) => item.name === name)?.count;
    return before ? (count - before) / before : null;
  };
}
