import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { FeatureCollection, Point } from 'geojson';

import { apiService } from '../services/api';
import { useStore } from '../store/useStore';
import type { MapAggregation } from '../types';
import { useCountries } from './useCountries';
import { useDateWindow } from './useDateWindow';
import { useThreats } from './useThreats';
import { useUnusualActivity } from './useUnusualActivity';

export type CountryBubble = {
  code: string;
  name: string;
  total: number;
  score: number | null;
  unusual: boolean;
};

const WORLD = { n: 90, s: -90, e: 180, w: -180 };
/** Coarse grid, whole world: one request that stays valid however the map is moved. */
const WORLD_ZOOM = 1;

/** Events per country, placed at the centre of where they happened. */
export function useCountryBubbles(themeCategory: string | null | undefined, enabled = true) {
  const { dateRange, dateWindowReady, eventRootCodes, geoFilter } = useStore();
  const { nameOf } = useCountries();
  const { byCode } = useThreats();
  const { codes } = useUnusualActivity();
  const { isCurrent } = useDateWindow();

  const { data } = useQuery({
    queryKey: ['country-bubbles', dateRange, eventRootCodes, geoFilter, themeCategory],
    queryFn: () =>
      apiService.getMapData(WORLD, WORLD_ZOOM, dateRange[0], dateRange[1], eventRootCodes, geoFilter, themeCategory),
    enabled: enabled && dateWindowReady,
    staleTime: 120_000,
    placeholderData: (prev) => prev,
  });

  return useMemo<FeatureCollection<Point, CountryBubble>>(() => {
    const totals = new Map<string, { total: number; lon: number; lat: number }>();
    for (const area of (data?.is_aggregated ? data.data : []) as MapAggregation[]) {
      if (!area.country_code) continue;
      const sum = totals.get(area.country_code) ?? { total: 0, lon: 0, lat: 0 };
      sum.total += area.intensity;
      sum.lon += area.lon * area.intensity;
      sum.lat += area.lat * area.intensity;
      totals.set(area.country_code, sum);
    }
    return {
      type: 'FeatureCollection',
      features: [...totals].map(([code, { total, lon, lat }]) => {
        const display = byCode.get(code)?.country_display ?? nameOf(code);
        return {
          type: 'Feature',
          geometry: { type: 'Point', coordinates: [lon / total, lat / total] },
          properties: {
            code,
            name: display.replace(/\s*\([A-Z0-9]{2,3}\)$/, ''),
            total,
            score: byCode.get(code)?.score ?? null,
            unusual: isCurrent && codes.has(code),
          },
        };
      }),
    };
  }, [data, byCode, nameOf, codes, isCurrent]);
}
