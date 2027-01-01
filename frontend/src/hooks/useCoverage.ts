import { useQuery } from '@tanstack/react-query';

import { apiService } from '../services/api';
import { useStore } from '../store/useStore';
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
