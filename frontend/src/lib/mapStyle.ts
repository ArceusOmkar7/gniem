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
  ramp: [string, string, string, string, string];
  conflict: string;
  coop: string;
  neutral: string;
  caution: string;
  outline: string;
  ink: string;
};

const DARK: MapPalette = {
  style: 'mapbox://styles/mapbox/dark-v11',
  land: '#2b3239',
  water: '#191e22',
  space: '#101316',
  ramp: ['#3f7f92', '#6fb3b8', '#d9c07a', '#e29a63', '#e6705f'],
  conflict: '#e67e73',
  coop: '#5fbfa9',
  neutral: '#93a0ac',
  caution: '#d9b36a',
  outline: '#191e22',
  ink: '#e9ecee',
};

const LIGHT: MapPalette = {
  style: 'mapbox://styles/mapbox/light-v11',
  land: '#fbfbfb',
  water: '#dbe2e6',
  space: '#f4f5f6',
  ramp: ['#8cc3d3', '#4f9fb0', '#d3a83f', '#d07a34', '#bf4338'],
  conflict: '#bf4338',
  coop: '#1a7c69',
  neutral: '#6b7680',
  caution: '#b07a12',
  outline: '#ffffff',
  ink: '#181d21',
};

export const mapPalette = (isDark: boolean) => (isDark ? DARK : LIGHT);

const RAMP_STOPS = [0.12, 0.35, 0.6, 0.8, 1];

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
  const alphas = [0.35, 0.6, 0.75, 0.85, 0.92];
  return {
    'heatmap-weight': WEIGHT,
    'heatmap-intensity': ['interpolate', ['linear'], ['zoom'], 0, 0.55, 3, 0.9, 6, 1.2, 9, 1.6],
    'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 0, 7, 3, 16, 6, 24, 9, 32],
    'heatmap-color': [
      'interpolate', ['linear'], ['heatmap-density'],
      0, withAlpha(ramp[0], 0),
      ...ramp.flatMap((color, i) => [RAMP_STOPS[i], withAlpha(color, alphas[i])]),
    ] as ExpressionSpecification,
    'heatmap-opacity': ['interpolate', ['linear'], ['zoom'], 0, 0.9, 9, 0.65],
  };
}

/** Aggregated points: size and colour both follow the event count. */
export function volumeCirclePaint(isDark: boolean): NonNullable<CircleLayerSpecification['paint']> {
  const { ramp, outline } = mapPalette(isDark);
  const radius = (min: number, max: number): ExpressionSpecification => [
    'interpolate', ['linear'], ['ln', ['+', ['get', 'intensity'], 1]], 1, min, 8, max,
  ];
  return {
    'circle-color': [
      'interpolate', ['linear'], ['ln', ['+', ['get', 'intensity'], 1]],
      ...ramp.flatMap((color, i) => [i * 2, color]),
    ] as ExpressionSpecification,
    'circle-radius': ['interpolate', ['linear'], ['zoom'], 0, radius(1.25, 6), 4, radius(2.5, 13), 9, radius(6, 26)],
    'circle-opacity': 0.8,
    'circle-stroke-width': 0.75,
    'circle-stroke-color': outline,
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

/** Rings mark a point without hiding what is underneath. */
export function ringPaint(color: string, near: number, far: number): NonNullable<CircleLayerSpecification['paint']> {
  return {
    'circle-color': color,
    'circle-opacity': 0.08,
    'circle-radius': ['interpolate', ['linear'], ['zoom'], 0, far, 10, near],
    'circle-stroke-width': 1.5,
    'circle-stroke-color': color,
    'circle-stroke-opacity': 0.9,
  };
}

/** Pulls Mapbox's neutral base style towards the app's own surfaces. */
export function tuneBasemap(map: MapboxMap, isDark: boolean) {
  const { land, water, space } = mapPalette(isDark);
  if (map.getLayer('land')?.type === 'background') map.setPaintProperty('land', 'background-color', land);
  if (map.getLayer('water')?.type === 'fill') map.setPaintProperty('water', 'fill-color', water);
  map.setFog({
    color: space,
    'high-color': space,
    'space-color': space,
    'horizon-blend': 0.02,
    'star-intensity': 0,
  });
}
