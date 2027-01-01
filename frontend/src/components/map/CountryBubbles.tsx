import { useMemo } from 'react';
import { Layer, Source } from 'react-map-gl/mapbox';
import type { FeatureCollection, Point } from 'geojson';

import type { CountryBubble } from '../../hooks/useCountryBubbles';
import { useStore } from '../../store/useStore';
import {
  COUNTRY_MAX_ZOOM,
  bubbleLabelLayout,
  bubbleLabelPaint,
  anchorPaint,
  bubblePaint,
  leaderPaint,
  unusualRingPaint,
} from '../../lib/mapStyle';
import { flatProjection, globeProjection, layoutBubbles, type Bounds, type Reserved } from '../../lib/layoutBubbles';

export const COUNTRY_BUBBLE_LAYER = 'country-bubbles';
/** Below this zoom the world is phone-sized, and only countries that stand out are drawn. */
const COMPACT_ZOOM = 0.6;
const standsOut = ({ score, unusual, total }: CountryBubble) => (score ?? 0) > 50 || unusual || total > 1500;

/**
 * One bubble per country: size is events, colour is reserved for elevated and
 * critical threat, an outer ring means unusual activity.
 */
export const CountryBubbles = ({
  data,
  zoom,
  globeCenter,
  bounds,
  reserved,
  show = 'bubbles',
}: {
  data: FeatureCollection<Point, CountryBubble>;
  zoom: number;
  /** Set when the map is a globe, so marks near its edge can be left out. */
  globeCenter?: [number, number];
  /** Visible area, for a map small enough that labels could be cut off. */
  bounds?: Bounds;
  /** Corners taken by overlays. Nothing is drawn half-hidden behind them. */
  reserved?: Reserved[];
  /** "names" swaps the bubbles for small anchor dots, for reading a heatmap. */
  show?: 'bubbles' | 'names' | 'none';
}) => {
  const { isDarkTheme, onlyUnusual: filterUnusual } = useStore();
  const onlyUnusual = filterUnusual && data.features.some((feature) => feature.properties.unusual);

  // Rounded: often enough to look continuous, rarely enough to stay cheap.
  const step = Math.round(Math.min(zoom, COUNTRY_MAX_ZOOM) * 8) / 8;
  const lon = globeCenter && Math.round(globeCenter[0] / 4) * 4;
  const lat = globeCenter && Math.round(globeCenter[1] / 4) * 4;
  const { bubbles, labels, leaders } = useMemo(() => {
    const features = step < COMPACT_ZOOM ? data.features.filter((f) => standsOut(f.properties)) : data.features;
    const projection =
      lon !== undefined && lat !== undefined ? globeProjection(step, [lon, lat]) : flatProjection(step);
    return layoutBubbles({ ...data, features }, projection, step, { bounds, reserved, namesOnly: show === 'names' });
  }, [data, step, lon, lat, bounds, reserved, show]);

  const marks = show === 'bubbles' ? 'visible' : 'none';
  const names = show === 'none' ? 'none' : 'visible';

  return (
    <>
      <Source id="country-leaders-source" type="geojson" data={leaders}>
        <Layer
          id="country-leaders"
          type="line"
          maxzoom={COUNTRY_MAX_ZOOM}
          layout={{ visibility: names }}
          paint={leaderPaint(isDarkTheme, onlyUnusual)}
        />
      </Source>
      <Source id="country-bubbles-source" type="geojson" data={bubbles}>
        <Layer
          id="country-bubble-rings"
          type="circle"
          maxzoom={COUNTRY_MAX_ZOOM}
          filter={['get', 'unusual']}
          layout={{ visibility: marks }}
          paint={unusualRingPaint(isDarkTheme)}
        />
        <Layer
          id={COUNTRY_BUBBLE_LAYER}
          type="circle"
          maxzoom={COUNTRY_MAX_ZOOM}
          layout={{ visibility: marks }}
          paint={bubblePaint(isDarkTheme, onlyUnusual)}
        />
        <Layer
          id="country-anchors"
          type="circle"
          maxzoom={COUNTRY_MAX_ZOOM}
          layout={{ visibility: show === 'names' ? 'visible' : 'none' }}
          paint={anchorPaint(isDarkTheme)}
        />
      </Source>
      <Source id="country-labels-source" type="geojson" data={labels}>
        <Layer
          id="country-bubble-labels"
          type="symbol"
          maxzoom={COUNTRY_MAX_ZOOM}
          layout={{ ...bubbleLabelLayout, visibility: names }}
          paint={bubbleLabelPaint(isDarkTheme, onlyUnusual)}
        />
      </Source>
    </>
  );
};
