import { useCallback, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';

import { apiService } from '../services/api';
import { useStore } from '../store/useStore';
import type { GeoDrillItem } from '../types';

export function countryCode(item: GeoDrillItem): string {
  return (item.code || item.name || '').toUpperCase();
}

export function countryLabel(item: GeoDrillItem): string {
  if (item.display) return item.display;
  if (item.code && item.name && item.name !== item.code) return `${item.name} (${item.code})`;
  return item.name;
}

/** Countries with events in the current window, plus a code -> "Name (CC)" lookup. */
export function useCountries() {
  const { dateRange, dateWindowReady } = useStore();
  const query = useQuery({
    queryKey: ['geo-drill', 'countries', dateRange[0], dateRange[1]],
    queryFn: () => apiService.getGeoDrill(dateRange[0], dateRange[1]),
    enabled: dateWindowReady,
    staleTime: 60_000,
  });

  const countries = useMemo(
    () => (query.data?.items ?? []).filter((item) => countryCode(item)),
    [query.data]
  );
  const names = useMemo(
    () => new Map(countries.map((item) => [countryCode(item), countryLabel(item)])),
    [countries]
  );
  // Stable, because map data and camera moves are derived from it.
  const nameOf = useCallback(
    (code: string | null | undefined) => (code ? names.get(code.toUpperCase()) ?? code : 'Unknown location'),
    [names]
  );

  return { countries, nameOf };
}
