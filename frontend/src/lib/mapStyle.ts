/**
 * Map paint. Mapbox layers can't read CSS variables, so the few colours the map
 * needs are repeated here per theme; keep them in step with index.css.
 */
import type { CircleLayerSpecification, ExpressionSpecification, HeatmapLayerSpecification, Map as MapboxMap, SymbolLayerSpecification } from 'mapbox-gl';

type MapPalette = {
  style: string;
  land: string;
  water: string;
  space: string;
  /** Event counts, low to high. One hue, so red stays reserved for conflict. */
  ramp: [string, string, string, string, string];
  volume: string;
  conflict: string;
  elevated: string;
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
  elevated: '#e0955f',
  coop: '#5fbfa9',
  neutral: '#93a0ac',
  caution: '#d9b36a',
  outline: '#191e22',
  ink: '#e9ecee',
  label: '#8f9aa4',
};

const LIGHT: MapPalette = {
  style: 'mapbox://styles/mapbox/light-v11',
  land: '#fbfbfb',
  water: '#dbe2e6',
  space: '#f4f5f6',
  ramp: ['#9ccbd9', '#5fa6bd', '#2f829f', '#145f7a', '#0b3b4d'],
  volume: '#17708f',
  conflict: '#bf4338',
  elevated: '#b3561c',
  coop: '#1a7c69',
  neutral: '#6b7680',
  caution: '#b07a12',
  outline: '#ffffff',
  ink: '#181d21',
  label: '#6f7a84',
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
    'heatmap-intensity': ['interpolate', ['linear'], ['zoom'], 0, 0.5, 1, 0.6, 2, 0.95, 6, 1.3, 9, 1.6],
    'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 0, 8, 1, 13, 3, 22, 6, 28, 9, 34],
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

/** Populated latitudes; Antarctica and the high Arctic would only cost space. */
export const WORLD_BOUNDS: [[number, number], [number, number]] = [[-150, -58], [178, 73]];

/** Past this zoom, country bubbles give way to the areas inside each country. */
export const COUNTRY_MAX_ZOOM = 4.2;

/** Bubbles shrink on a small world map and grow as countries spread apart. */
const ZOOM_SCALE: [zoom: number, scale: number][] = [[0, 0.42], [0.9, 0.7], [1.6, 0.95], [4, 1.35]];

const scaleAt = (zoom: number) => {
  const next = ZOOM_SCALE.findIndex(([stop]) => stop >= zoom);
  if (next === -1) return ZOOM_SCALE[ZOOM_SCALE.length - 1][1];
  if (next === 0) return ZOOM_SCALE[0][1];
  const [z0, s0] = ZOOM_SCALE[next - 1];
  const [z1, s1] = ZOOM_SCALE[next];
  return s0 + ((zoom - z0) / (z1 - z0)) * (s1 - s0);
};

/** Radius from a country total: square root, so area tracks the count. */
const countrySize = (low: number, high: number, divide = 1, extra = 0): ExpressionSpecification =>
  [
    'interpolate', ['linear'], ['zoom'],
    ...ZOOM_SCALE.flatMap(([zoom, scale]) => [
      zoom,
      [
        'interpolate', ['linear'], ['sqrt', ['get', 'total']],
        1, (low * scale + extra) / divide,
        60, (high * scale + extra) / divide,
      ],
    ]),
  ] as ExpressionSpecification;

const LOW_RADIUS = 3;
const HIGH_RADIUS = 27;
const LABEL_SIZE = 12;

/** Size in px for a country total; the legends draw from the same scale. */
export const countryRadius = (total: number, zoom: number) =>
  (LOW_RADIUS + ((Math.min(Math.sqrt(total), 60) - 1) / 59) * (HIGH_RADIUS - LOW_RADIUS)) * scaleAt(zoom);

export function bubblePaint(isDark: boolean): NonNullable<CircleLayerSpecification['paint']> {
  const { volume, elevated, conflict } = mapPalette(isDark);
  const score: ExpressionSpecification = ['coalesce', ['get', 'score'], 0];
  const color: ExpressionSpecification = ['case', ['>', score, 70], conflict, ['>', score, 50], elevated, volume];
  return {
    'circle-color': color,
    'circle-radius': countrySize(LOW_RADIUS, HIGH_RADIUS),
    'circle-opacity': ['case', ['>', score, 50], 0.42, 0.26],
    'circle-stroke-width': 1.25,
    'circle-stroke-color': color,
  };
}

export function unusualRingPaint(isDark: boolean): NonNullable<CircleLayerSpecification['paint']> {
  return {
    'circle-color': 'transparent',
    'circle-radius': countrySize(LOW_RADIUS, HIGH_RADIUS, 1, 4),
    'circle-stroke-width': 1.25,
    'circle-stroke-color': mapPalette(isDark).ink,
  };
}

export const bubbleLabelLayout: NonNullable<SymbolLayerSpecification['layout']> = {
  // On a phone-sized world only the countries that matter most are named.
  'text-field': [
    'step', ['zoom'],
    ['case', ['any', ['>', ['coalesce', ['get', 'score'], 0], 65], ['>', ['get', 'total'], 2000]], ['get', 'name'], ''],
    0.6, ['get', 'name'],
  ],
  'text-font': ['DIN Pro Medium', 'Arial Unicode MS Regular'],
  'text-size': LABEL_SIZE,
  'text-variable-anchor': ['top', 'right', 'left', 'bottom'],
  // In ems: the bubble radius plus a gap that clears the unusual ring, over the text size.
  'text-radial-offset': countrySize(LOW_RADIUS, HIGH_RADIUS, LABEL_SIZE, 6),
  'text-justify': 'auto',
  'text-max-width': 8,
  'text-padding': 3,
  // High threat first, then volume: those labels win when space is short.
  'symbol-sort-key': ['-', 0, ['+', ['get', 'total'], ['*', 200, ['coalesce', ['get', 'score'], 0]]]],
};

export function bubbleLabelPaint(isDark: boolean): NonNullable<SymbolLayerSpecification['paint']> {
  const { ink, land } = mapPalette(isDark);
  return { 'text-color': ink, 'text-halo-color': land, 'text-halo-width': 1.5 };
}

/** Swaps Mapbox's country names out while our own labels are showing. */
export function showBaseCountryLabels(map: MapboxMap, everyZoom: boolean) {
  if (map.getLayer('country-label')) map.setLayerZoomRange('country-label', everyZoom ? 1 : COUNTRY_MAX_ZOOM, 10);
}

/**
 * Pulls Mapbox's neutral base style towards the app's own surfaces. Safe to call
 * on every styledata event: it returns false once the colours are in place.
 */
export function tuneBasemap(map: MapboxMap, isDark: boolean): boolean {
  const { land, water, space, label } = mapPalette(isDark);
  if (map.getLayer('land')?.type !== 'background' || map.getLayer('water')?.type !== 'fill') return false;
  if (map.getPaintProperty('land', 'background-color') === land) return false;

  map.setPaintProperty('land', 'background-color', land);
  map.setPaintProperty('water', 'fill-color', water);
  for (const id of ['national-park', 'landuse', 'continent-label']) {
    if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', 'none');
  }
  // City names only help once a country fills the view.
  for (const id of ['settlement-major-label', 'settlement-minor-label']) {
    if (map.getLayer(id)) map.setLayerZoomRange(id, COUNTRY_MAX_ZOOM, 22);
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
  return true;
}
