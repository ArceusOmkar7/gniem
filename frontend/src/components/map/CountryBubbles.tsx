import { useMemo } from 'react';
import { Layer, Source } from 'react-map-gl/mapbox';
import type { FeatureCollection, Point } from 'geojson';

import type { CountryBubble } from '../../hooks/useCountryBubbles';
import { useStore } from '../../store/useStore';
import {
  COUNTRY_MAX_ZOOM,
  bubbleLabelLayout,
  bubbleLabelPaint,
  bubblePaint,
  leaderPaint,
  unusualRingPaint,
} from '../../lib/mapStyle';
import { layoutBubbles } from '../../lib/layoutBubbles';

export const COUNTRY_BUBBLE_LAYER = 'country-bubbles';
/** Below this zoom the whole world is phone-sized, and only high threat is named. */
const COMPACT_ZOOM = 0.6;
const COMPACT_MIN_SCORE = 62;

/**
 * One bubble per country: size is events, colour is reserved for elevated and
 * critical threat, an outer ring means unusual activity.
 */
export const CountryBubbles = ({
  data,
  zoom,
  visible = true,
}: {
  data: FeatureCollection<Point, CountryBubble>;
  zoom: number;
  visible?: boolean;
}) => {
  const { isDarkTheme } = useStore();
  const visibility = visible ? 'visible' : 'none';

  // Quarter steps: often enough to look continuous, rare enough to stay cheap.
  const step = Math.round(Math.min(zoom, COUNTRY_MAX_ZOOM) * 4) / 4;
  const { bubbles, labels, leaders } = useMemo(
    () => layoutBubbles(data, step, step < COMPACT_ZOOM ? COMPACT_MIN_SCORE : 0),
    [data, step]
  );

  return (
    <>
      <Source id="country-leaders-source" type="geojson" data={leaders}>
        <Layer
          id="country-leaders"
          type="line"
          maxzoom={COUNTRY_MAX_ZOOM}
          layout={{ visibility }}
          paint={leaderPaint(isDarkTheme)}
        />
      </Source>
      <Source id="country-bubbles-source" type="geojson" data={bubbles}>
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
          layout={{ visibility }}
          paint={bubblePaint(isDarkTheme)}
        />
      </Source>
      <Source id="country-labels-source" type="geojson" data={labels}>
        <Layer
          id="country-bubble-labels"
          type="symbol"
          maxzoom={COUNTRY_MAX_ZOOM}
          layout={{ ...bubbleLabelLayout, visibility }}
          paint={bubbleLabelPaint(isDarkTheme)}
        />
      </Source>
    </>
  );
};
