import { useEffect, useMemo } from 'react';
import { Layer, Source, useMap } from 'react-map-gl/mapbox';
import type { FeatureCollection, Point } from 'geojson';

import type { CountryBubble } from '../../hooks/useCountryBubbles';
import { useStore } from '../../store/useStore';
import {
  COUNTRY_MAX_ZOOM,
  bubbleLabelLayout,
  bubbleLabelPaint,
  bubbleObstacleLayout,
  bubblePaint,
  leaderPaint,
  unusualRingPaint,
} from '../../lib/mapStyle';
import { spreadBubbles } from '../../lib/spreadBubbles';

export const COUNTRY_BUBBLE_LAYER = 'country-bubbles';
const BLANK_IMAGE = 'bubble-obstacle';
const BLANK_SIZE = 64;

/**
 * One bubble per country: size is events, colour is reserved for elevated and
 * critical threat, an outer ring means unusual activity.
 *
 * Bubbles push apart rather than overlap, and each also places an invisible icon
 * of its own size. Mapbox keeps labels clear of icons (but not of circles), so a
 * name can only ever sit next to its own bubble; without room it is left out.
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
  const { current: map } = useMap();
  const visibility = visible ? 'visible' : 'none';

  // Quarter steps: often enough to look continuous, rare enough to stay cheap.
  // No room for names on a phone-sized world; tapping a bubble opens its dossier.
  const hasLabels = visible && zoom > 0.4;
  const step = Math.round(Math.min(zoom, COUNTRY_MAX_ZOOM) * 4) / 4;
  const { bubbles, leaders } = useMemo(() => spreadBubbles(data, step), [data, step]);

  useEffect(() => {
    if (!map) return;
    const provideImage = () => {
      if (map.hasImage(BLANK_IMAGE)) return;
      map.addImage(BLANK_IMAGE, {
        width: BLANK_SIZE,
        height: BLANK_SIZE,
        data: new Uint8Array(BLANK_SIZE * BLANK_SIZE * 4),
      });
    };
    map.on('styleimagemissing', provideImage);
    return () => {
      map.off('styleimagemissing', provideImage);
    };
  }, [map]);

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
        <Layer
          id="country-bubble-labels"
          type="symbol"
          maxzoom={COUNTRY_MAX_ZOOM}
          layout={{ ...bubbleLabelLayout, visibility: hasLabels ? 'visible' : 'none' }}
          paint={bubbleLabelPaint(isDarkTheme)}
        />
        {/* Above the labels, because Mapbox places upper symbol layers first. */}
        <Layer
          id="country-bubble-obstacles"
          type="symbol"
          maxzoom={COUNTRY_MAX_ZOOM}
          layout={{ ...bubbleObstacleLayout(BLANK_IMAGE, BLANK_SIZE), visibility }}
        />
      </Source>
    </>
  );
};
