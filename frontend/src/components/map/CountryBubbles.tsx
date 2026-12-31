import { Layer, Source } from 'react-map-gl/mapbox';
import type { FeatureCollection, Point } from 'geojson';

import type { CountryBubble } from '../../hooks/useCountryBubbles';
import { useStore } from '../../store/useStore';
import { COUNTRY_MAX_ZOOM, bubbleLabelLayout, bubbleLabelPaint, bubblePaint, unusualRingPaint } from '../../lib/mapStyle';

export const COUNTRY_BUBBLE_LAYER = 'country-bubbles';

/**
 * One bubble per country: size is events, colour is reserved for elevated and
 * critical threat, an outer ring means unusual activity. Labels are ours, so
 * they sit beside their bubble instead of underneath it.
 */
export const CountryBubbles = ({
  data,
  visible = true,
}: {
  data: FeatureCollection<Point, CountryBubble>;
  visible?: boolean;
}) => {
  const { isDarkTheme } = useStore();
  const visibility = visible ? 'visible' : 'none';
  return (
    <Source id="country-bubbles-source" type="geojson" data={data}>
      <Layer
        id="country-bubble-rings"
        type="circle"
        maxzoom={COUNTRY_MAX_ZOOM}
        filter={['get', 'unusual']}
        layout={{ visibility }}
        paint={unusualRingPaint(isDarkTheme)}
      />
      <Layer
        id={COUNTRY_BUBBLE_LAYER}
        type="circle"
        maxzoom={COUNTRY_MAX_ZOOM}
        layout={{ visibility, 'circle-sort-key': ['-', ['get', 'total']] }}
        paint={bubblePaint(isDarkTheme)}
      />
      <Layer
        id="country-bubble-labels"
        type="symbol"
        maxzoom={COUNTRY_MAX_ZOOM}
        layout={{ ...bubbleLabelLayout, visibility }}
        paint={bubbleLabelPaint(isDarkTheme)}
      />
    </Source>
  );
};
