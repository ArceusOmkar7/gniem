import type { Feature, FeatureCollection, LineString, Point } from 'geojson';

import type { CountryBubble } from '../hooks/useCountryBubbles';
import { countryRadius } from './mapStyle';

const TILE = 512;
const GAP = 2;
const RING = 4;
const ITERATIONS = 80;
/** Pull back towards the true position on every step, so bubbles only move as far as they must. */
const HOME_PULL = 0.04;

const toPixels = ([lon, lat]: number[], size: number) => {
  const sin = Math.sin((lat * Math.PI) / 180);
  return {
    x: ((lon + 180) / 360) * size,
    y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * size,
  };
};

const toLngLat = (x: number, y: number, size: number): [number, number] => [
  (x / size) * 360 - 180,
  (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / size))) * 180) / Math.PI,
];

/**
 * Moves overlapping bubbles apart at a given zoom, heavier ones less than light
 * ones, and returns a short leader line for any that moved clear of its country.
 */
export function spreadBubbles(data: FeatureCollection<Point, CountryBubble>, zoom: number) {
  const size = TILE * 2 ** zoom;
  const nodes = data.features.map((feature) => {
    const home = toPixels(feature.geometry.coordinates, size);
    const { total, unusual } = feature.properties;
    return { feature, home, ...home, r: countryRadius(total, zoom) + (unusual ? RING : 0) };
  });

  for (let step = 0; step < ITERATIONS; step++) {
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i];
        const b = nodes[j];
        const dx = b.x - a.x || 0.01;
        const dy = b.y - a.y || 0.01;
        const distance = Math.hypot(dx, dy);
        const overlap = a.r + b.r + GAP - distance;
        if (overlap <= 0) continue;
        const share = (b.r * b.r) / (a.r * a.r + b.r * b.r);
        const ux = dx / distance;
        const uy = dy / distance;
        a.x -= ux * overlap * share;
        a.y -= uy * overlap * share;
        b.x += ux * overlap * (1 - share);
        b.y += uy * overlap * (1 - share);
      }
    }
    if (step < ITERATIONS - 20) {
      for (const node of nodes) {
        node.x += (node.home.x - node.x) * HOME_PULL;
        node.y += (node.home.y - node.y) * HOME_PULL;
      }
    }
  }

  const leaders: Feature<LineString>[] = [];
  const features = nodes.map(({ feature, home, x, y, r }): Feature<Point, CountryBubble> => {
    const coordinates = toLngLat(x, y, size);
    if (Math.hypot(x - home.x, y - home.y) > r + 1) {
      leaders.push({
        type: 'Feature',
        geometry: { type: 'LineString', coordinates: [feature.geometry.coordinates, coordinates] },
        properties: {},
      });
    }
    return { ...feature, geometry: { type: 'Point', coordinates } };
  });

  return {
    bubbles: { type: 'FeatureCollection', features } as FeatureCollection<Point, CountryBubble>,
    leaders: { type: 'FeatureCollection', features: leaders } as FeatureCollection<LineString>,
  };
}
