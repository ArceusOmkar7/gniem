import { useMemo } from 'react';

import { useStore } from '../store/useStore';

/**
 * Where lists and charts look. Opening a country narrows them to it without
 * touching the Country filter, which also narrows the map and the ranking.
 */
export function useScopedGeo() {
  const { scope, geoFilter } = useStore();
  return useMemo(
    () => (scope && scope !== geoFilter.countryCode ? { countryCode: scope, stateName: null, cityName: null } : geoFilter),
    [scope, geoFilter]
  );
}
