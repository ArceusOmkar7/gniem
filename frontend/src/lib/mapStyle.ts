/**
 * Map paint. Mapbox layers can't read CSS variables, so the few colours the map
 * needs are repeated here per theme; keep them in step with index.css.
 */
import type { CircleLayerSpecification, ExpressionSpecification, HeatmapLayerSpecification, Map as MapboxMap } from 'mapbox-gl';

type MapPalette = {
  style: string;
  land: string;
  water: string;
  space: string;
  /** Event counts, low to high. One hue, so red stays reserved for conflict. */
  ramp: [string, string, string, string, string];
  volume: string;
  conflict: string;
  coop: string;
  neutral: string;
  caution: string;
  outline: string;
  ink: string;
  label: string;
};

const DARK: MapPalette = {
  style: 'mapbox://styles/mapbox/dark-v11',
  land: '#2b3239',
  water: '#1b2126',
  space: '#0e1114',
  ramp: ['#2f6476', '#4c92a8', '#72bcd4', '#a9dcec', '#eefafd'],
  volume: '#72bcd4',
  conflict: '#e67e73',
  coop: '#5fbfa9',
  neutral: '#93a0ac',
  caution: '#d9b36a',
  outline: '#191e22',
  ink: '#e9ecee',
  label: '#b9c2ca',
};

const LIGHT: MapPalette = {
  style: 'mapbox://styles/mapbox/light-v11',
  land: '#fbfbfb',
  water: '#dbe2e6',
  space: '#f4f5f6',
  ramp: ['#9ccbd9', '#5fa6bd', '#2f829f', '#145f7a', '#0b3b4d'],
  volume: '#17708f',
  conflict: '#bf4338',
  coop: '#1a7c69',
  neutral: '#6b7680',
  caution: '#b07a12',
  outline: '#ffffff',
  ink: '#181d21',
  label: '#48525b',
};

export const mapPalette = (isDark: boolean) => (isDark ? DARK : LIGHT);

const RAMP_STOPS = [0.1, 0.3, 0.55, 0.8, 1];

export const rampGradient = (isDark: boolean) => `linear-gradient(to right, ${mapPalette(isDark).ramp.join(', ')})`;

const withAlpha = (hex: string, alpha: number) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
};

/** Log-scaled event count, 0 to 1. Counts span five orders of magnitude. */
const WEIGHT: ExpressionSpecification = [
  'interpolate', ['linear'],
  ['ln', ['+', ['coalesce', ['get', 'intensity'], ['get', 'num_mentions'], 1], 1]],
  0, 0,
  9, 1,
];

export function heatmapPaint(isDark: boolean): NonNullable<HeatmapLayerSpecification['paint']> {
  const { ramp } = mapPalette(isDark);
  const alphas = [0.4, 0.65, 0.8, 0.9, 0.95];
  return {
    'heatmap-weight': WEIGHT,
    'heatmap-intensity': ['interpolate', ['linear'], ['zoom'], 0, 0.55, 1, 0.7, 2, 1.05, 6, 1.3, 9, 1.6],
    'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 0, 7, 3, 16, 6, 24, 9, 32],
    'heatmap-color': [
      'interpolate', ['linear'], ['heatmap-density'],
      0, withAlpha(ramp[0], 0),
      ...ramp.flatMap((color, i) => [RAMP_STOPS[i], withAlpha(color, alphas[i])]),
    ] as ExpressionSpecification,
    'heatmap-opacity': ['interpolate', ['linear'], ['zoom'], 0, 0.9, 9, 0.65],
  };
}

/** Total events in a point, whether it is one grid area or a cluster of them. */
const COUNT: ExpressionSpecification = ['coalesce', ['get', 'total'], ['get', 'intensity'], 1];

/** Radius in px for a count. Area grows with volume; the legend draws from this too. */
const RADII: [count: number, radius: number][] = [[1, 2.5], [10, 5], [100, 10], [1000, 19], [5000, 28]];

export const volumeRadius = (count: number) => RADII.find(([n]) => n === count)?.[1] ?? RADII[0][1];

/** Aggregated points: one colour, size carries the count. */
export function volumeCirclePaint(isDark: boolean): NonNullable<CircleLayerSpecification['paint']> {
  const { volume } = mapPalette(isDark);
  return {
    'circle-color': volume,
    'circle-radius': [
      'interpolate', ['linear'], ['ln', COUNT],
      ...RADII.flatMap(([count, radius]) => [Math.log(count), radius]),
    ] as ExpressionSpecification,
    'circle-opacity': isDark ? 0.34 : 0.28,
    'circle-stroke-width': 1.25,
    'circle-stroke-color': volume,
    'circle-stroke-opacity': 0.95,
  };
}

/** Individual events, coloured by Goldstein scale. */
export function eventCirclePaint(isDark: boolean, selectedId: number | null): NonNullable<CircleLayerSpecification['paint']> {
  const { conflict, coop, neutral, outline, ink } = mapPalette(isDark);
  const isSelected: ExpressionSpecification = ['==', ['to-number', ['get', 'global_event_id']], selectedId ?? -1];
  const goldstein: ExpressionSpecification = ['coalesce', ['get', 'goldstein_scale'], 0];
  return {
    'circle-color': ['case', ['<', goldstein, -2], conflict, ['>', goldstein, 2], coop, neutral],
    'circle-radius': [
      'interpolate', ['linear'], ['ln', ['+', ['coalesce', ['get', 'num_mentions'], 0], 1]],
      0, 6,
      8, 20,
    ],
    'circle-opacity': 0.88,
    'circle-stroke-width': ['case', isSelected, 2.5, 1],
    'circle-stroke-color': ['case', isSelected, ink, outline],
  };
}

/** Widely covered single events: small solid dots over the counts. */
export function popularPaint(isDark: boolean): NonNullable<CircleLayerSpecification['paint']> {
  const { ink, water } = mapPalette(isDark);
  return {
    'circle-color': ink,
    'circle-radius': ['interpolate', ['linear'], ['zoom'], 0, 2.5, 6, 4, 10, 6],
    'circle-stroke-width': 1.5,
    'circle-stroke-color': water,
  };
}

/** Countries with unusual activity: a double ring, the only amber mark on the map. */
export function unusualPaint(isDark: boolean, ring: 'inner' | 'outer'): NonNullable<CircleLayerSpecification['paint']> {
  const offset = ring === 'inner' ? 0 : 4;
  return {
    'circle-color': 'transparent',
    'circle-radius': ['interpolate', ['linear'], ['zoom'], 0, 5 + offset, 4, 9 + offset, 10, 24 + offset],
    'circle-stroke-width': ring === 'inner' ? 2 : 1,
    'circle-stroke-color': mapPalette(isDark).caution,
  };
}

/**
 * Pulls Mapbox's neutral base style towards the app's own surfaces. Safe to call
 * on every styledata event: it does nothing once the colours are in place.
 */
export function tuneBasemap(map: MapboxMap, isDark: boolean) {
  const { land, water, space, label } = mapPalette(isDark);
  if (map.getLayer('land')?.type !== 'background' || map.getLayer('water')?.type !== 'fill') return;
  if (map.getPaintProperty('land', 'background-color') === land) return;

  map.setPaintProperty('land', 'background-color', land);
  map.setPaintProperty('water', 'fill-color', water);
  for (const id of ['national-park', 'landuse', 'continent-label']) {
    if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', 'none');
  }
  // City names only help once a country fills the view.
  for (const id of ['settlement-major-label', 'settlement-minor-label']) {
    if (map.getLayer(id)) map.setLayerZoomRange(id, 3.5, 22);
  }
  for (const id of ['country-label', 'settlement-major-label']) {
    if (!map.getLayer(id)) continue;
    map.setPaintProperty(id, 'text-color', label);
    map.setPaintProperty(id, 'text-halo-color', land);
    map.setPaintProperty(id, 'text-halo-width', 1.75);
  }
  map.setFog({
    color: space,
    'high-color': space,
    'space-color': space,
    'horizon-blend': 0.015,
    'star-intensity': 0,
  });
}
