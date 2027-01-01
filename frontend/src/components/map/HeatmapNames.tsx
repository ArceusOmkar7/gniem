import { useMemo } from 'react';
import { Layer, Source } from 'react-map-gl/mapbox';
import type { FeatureCollection, Point } from 'geojson';

import type { CountryBubble } from '../../hooks/useCountryBubbles';
import { useStore } from '../../store/useStore';
import { COUNTRY_MAX_ZOOM, bubbleLabelPaint } from '../../lib/mapStyle';

/**
 * Where to name countries so large that their events sit far from their middle
 * (most Canadian events hug the US border). Keyed by GDELT's FIPS codes.
 */
const MIDDLES: Record<string, [number, number]> = {
  CA: [-106, 60],
  US: [-99, 40],
  RS: [92, 63],
  CH: [103, 37],
  BR: [-53, -10],
  AS: [134, -25],
  KZ: [67, 48],
};

/** Country names over the heatmap, busiest first, each set beside its country's centre. */
export const HeatmapNames = ({ data, show }: { data: FeatureCollection<Point, CountryBubble>; show: boolean }) => {
  const { isDarkTheme } = useStore();
  const names = useMemo<FeatureCollection<Point, CountryBubble>>(
    () => ({
      ...data,
      features: data.features.map((feature) => ({
        ...feature,
        geometry: { type: 'Point', coordinates: MIDDLES[feature.properties.code] ?? feature.geometry.coordinates },
      })),
    }),
    [data]
  );
  return (
    <Source id="heatmap-names-source" type="geojson" data={names}>
      <Layer
        id="heatmap-names"
        type="symbol"
        maxzoom={COUNTRY_MAX_ZOOM}
        layout={{
          visibility: show ? 'visible' : 'none',
          'text-field': ['get', 'name'],
          'text-font': ['DIN Pro Medium', 'Arial Unicode MS Regular'],
          'text-size': 11.5,
          'text-variable-anchor': ['top', 'bottom', 'left', 'right'],
          'text-radial-offset': 1.1,
          'text-justify': 'auto',
          'text-padding': 3,
          'symbol-sort-key': ['-', 0, ['get', 'total']],
        }}
        paint={bubbleLabelPaint(isDarkTheme)}
      />
    </Source>
  );
};
