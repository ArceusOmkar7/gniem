/**
 * Map paint. Mapbox layers can't read CSS variables, so the few colours the map
 * needs are repeated here per theme; keep them in step with index.css.
 */
import type { CircleLayerSpecification, ExpressionSpecification, HeatmapLayerSpecification, LineLayerSpecification, Map as MapboxMap, SymbolLayerSpecification } from 'mapbox-gl';

type MapPalette = {
  style: string;
  land: string;
  water: string;
  space: string;
  /** Event density, low to high: a hue found nowhere else on the map. */
  ramp: [string, string, string, string, string];
  volume: string;
  /** Countries below an elevated threat score. */
  quiet: string;
  conflict: string;
  elevated: string;
  coop: string;
  neutral: string;
  outline: string;
  ink: string;
  label: string;
};

const DARK: MapPalette = {
  style: 'mapbox://styles/mapbox/dark-v11',
  land: '#463c32',
  water: '#1b302d',
  space: '#1a1613',
  ramp: ['#6a4a8f', '#a861b8', '#e07fb0', '#fbb89a', '#fff3d6'],
  volume: '#6fcdb7',
  quiet: '#b9a78f',
  conflict: '#f0705f',
  elevated: '#f0a24f',
  coop: '#8dc77a',
  neutral: '#b5a797',
  outline: '#1b302d',
  ink: '#f8f1e8',
  label: '#c4b6a4',
};

const LIGHT: MapPalette = {
  style: 'mapbox://styles/mapbox/light-v11',
  land: '#fdf9f1',
  water: '#bddcd4',
  space: '#f5eee2',
  ramp: ['#c98fd0', '#aa5fb4', '#87409a', '#61277a', '#3a1250'],
  volume: '#0f7a6b',
  quiet: '#a08d74',
  conflict: '#d6493a',
  elevated: '#ea9436',
  coop: '#3f7a34',
  neutral: '#8a7c6b',
  outline: '#ffffff',
  ink: '#2a211a',
  label: '#75685a',
};

export const mapPalette = (isDark: boolean) => (isDark ? DARK : LIGHT);

const RAMP_STOPS = [0.06, 0.25, 0.5, 0.75, 1];

export const rampGradient = (isDark: boolean) => `linear-gradient(to right, ${mapPalette(isDark).ramp.join(', ')})`;

/** Map text is drawn from the page's own font, so labels match the interface. */
export const MAP_FONT = '"Inter Variable", sans-serif';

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
  const alphas = [0.42, 0.7, 0.82, 0.92, 0.97];
  return {
    'heatmap-weight': WEIGHT,
    'heatmap-intensity': ['interpolate', ['linear'], ['zoom'], 0, 0.34, 1, 0.52, 2, 0.55, 4, 0.9, 9, 1.4],
    'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 0, 8, 1, 12, 3, 21, 6, 28, 9, 34],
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

/** Centred so Antarctica and the high Arctic, rather than people, fall off the edges. */
const WORLD_CENTER: [number, number] = [14, 31];

/** Camera that shows every longitude once in a flat map of the given width. */
/** The small map trades empty ocean and Arctic for room where the countries are. */
export const overviewView = (width: number) => ({
  center: [width < 480 ? 26 : 16, 21] as [number, number],
  zoom: Math.log2(width / 512) + (width < 480 ? 0.24 : 0.02),
});

export const worldView = (width: number) => ({
  // A phone is too narrow for every longitude; lean west so the Americas stay in.
  center: width < 480 ? ([2, 24] as [number, number]) : WORLD_CENTER,
  // Trades the empty Pacific and the poles for room where countries crowd.
  zoom: Math.log2(width / 512) + (width < 480 ? 0 : 0.3),
});

/** Past this zoom, country bubbles give way to the areas inside each country. */
export const COUNTRY_MAX_ZOOM = 4.2;

/** Bubbles shrink on a small world map and grow as countries spread apart. */
const ZOOM_SCALE: [zoom: number, scale: number][] = [[0, 0.36], [0.9, 0.48], [1.6, 0.68], [3, 1.05], [4, 1.3]];

const scaleAt = (zoom: number) => {
  const next = ZOOM_SCALE.findIndex(([stop]) => stop >= zoom);
  if (next === -1) return ZOOM_SCALE[ZOOM_SCALE.length - 1][1];
  if (next === 0) return ZOOM_SCALE[0][1];
  const [z0, s0] = ZOOM_SCALE[next - 1];
  const [z1, s1] = ZOOM_SCALE[next];
  return s0 + ((zoom - z0) / (z1 - z0)) * (s1 - s0);
};

/** Radius from a country total: square root, so area tracks the count. */
const countrySize = (low: number, high: number, extra = 0): ExpressionSpecification =>
  [
    'interpolate', ['linear'], ['zoom'],
    ...ZOOM_SCALE.flatMap(([zoom, scale]) => [
      zoom,
      [
        'interpolate', ['linear'], ['sqrt', ['get', 'total']],
        1, low * scale + extra,
        60, high * scale + extra,
      ],
    ]),
  ] as ExpressionSpecification;

const LOW_RADIUS = 3;
const HIGH_RADIUS = 27;
/** Clearance between a bubble and its unusual-activity ring. */
export const UNUSUAL_RING = 4;

/** Size in px for a country total; the legends draw from the same scale. */
export const countryRadius = (total: number, zoom: number) =>
  (LOW_RADIUS + ((Math.min(Math.sqrt(total), 60) - 1) / 59) * (HIGH_RADIUS - LOW_RADIUS)) * scaleAt(zoom);

/** Steps back everything that isn't unusual while that filter is on. */
const emphasis = (onlyUnusual: boolean): ExpressionSpecification | number =>
  onlyUnusual ? ['case', ['to-boolean', ['get', 'unusual']], 1, 0.22] : 1;

export function bubblePaint(isDark: boolean, onlyUnusual = false): NonNullable<CircleLayerSpecification['paint']> {
  const { quiet, elevated, conflict, water, ink } = mapPalette(isDark);
  const score: ExpressionSpecification = ['coalesce', ['get', 'score'], 0];
  const color: ExpressionSpecification = ['case', ['>', score, 70], conflict, ['>', score, 50], elevated, quiet];
  return {
    'circle-color': color,
    'circle-opacity': emphasis(onlyUnusual),
    'circle-stroke-opacity': emphasis(onlyUnusual),
    'circle-radius': countrySize(LOW_RADIUS, HIGH_RADIUS),
    // Outlines repeat the level: heavy for critical, fine for elevated, none below.
    'circle-stroke-width': ['case', ['>', score, 70], 2, 1],
    'circle-stroke-color': ['case', ['>', score, 50], ink, water],
  };
}

/** A pin-prick that ties each name to its country without hiding the heat. */
export const anchorPaint = (isDark: boolean): NonNullable<CircleLayerSpecification['paint']> => ({
  'circle-radius': 1.75,
  'circle-color': mapPalette(isDark).ink,
  'circle-stroke-width': 1,
  'circle-stroke-color': mapPalette(isDark).space,
});

export function unusualRingPaint(isDark: boolean): NonNullable<CircleLayerSpecification['paint']> {
  return {
    'circle-color': 'transparent',
    'circle-radius': countrySize(LOW_RADIUS, HIGH_RADIUS, UNUSUAL_RING),
    'circle-stroke-width': 1.25,
    'circle-stroke-color': mapPalette(isDark).ink,
  };
}

/** Positions are already settled in layoutBubbles, so Mapbox just draws them. */
export const bubbleLabelLayout: NonNullable<SymbolLayerSpecification['layout']> = {
  'text-field': ['get', 'name'],
  'text-font': ['DIN Pro Medium', 'Arial Unicode MS Regular'],
  'text-size': 11.5,
  'text-anchor': ['get', 'anchor'],
  'text-max-width': 20,
  'text-allow-overlap': true,
  'text-ignore-placement': true,
};

export const leaderPaint = (isDark: boolean, onlyUnusual = false): NonNullable<LineLayerSpecification['paint']> => ({
  'line-color': mapPalette(isDark).label,
  'line-width': 0.75,
  'line-opacity': onlyUnusual ? ['case', ['to-boolean', ['get', 'unusual']], 1, 0] : 1,
});

export function bubbleLabelPaint(isDark: boolean, onlyUnusual = false): NonNullable<SymbolLayerSpecification['paint']> {
  return {
    'text-color': mapPalette(isDark).ink,
    'text-halo-color': isDark ? 'rgba(18, 16, 13, 0.9)' : 'rgba(255, 253, 249, 0.92)',
    'text-halo-width': 1,
    'text-opacity': onlyUnusual ? ['case', ['to-boolean', ['get', 'unusual']], 1, 0] : 1,
  };
}

/** Swaps Mapbox's country names out at the zooms where our own labels show. */
export function showBaseCountryLabels(map: MapboxMap, everyZoom: boolean) {
  if (map.getLayer('country-label')) map.setLayerZoomRange('country-label', everyZoom ? 1 : COUNTRY_MAX_ZOOM, 10);
}

/** A heatmap needs a darker (or plainer) ground than the bubbles do. */
export function setHeatmapGround(map: MapboxMap, isDark: boolean, active: boolean) {
  if (map.getLayer('land')?.type !== 'background') return;
  map.setPaintProperty('land', 'background-color', active && isDark ? '#3d332b' : mapPalette(isDark).land);
}

/**
 * Pulls Mapbox's neutral base style towards the app's own surfaces. Safe to call
 * on every styledata event: it returns false once the colours are in place.
 */
export function tuneBasemap(map: MapboxMap, isDark: boolean): boolean {
  const { land, water, space, label } = mapPalette(isDark);
  if (map.getLayer('land')?.type !== 'background' || map.getLayer('water')?.type !== 'fill') return false;
  if (map.getPaintProperty('water', 'fill-color') === water) return false;

  map.setPaintProperty('land', 'background-color', land);
  map.setPaintProperty('water', 'fill-color', water);
  for (const id of ['national-park', 'landuse', 'continent-label']) {
    if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', 'none');
  }
  // City names only help once a country fills the view.
  for (const id of ['settlement-major-label', 'settlement-minor-label']) {
    if (map.getLayer(id)) map.setLayerZoomRange(id, COUNTRY_MAX_ZOOM, 22);
  }
  for (const id of ['water-point-label', 'water-line-label', 'state-label']) {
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
    // Pushed out so the globe's edge never dims a marker's colour.
    range: [18, 20],
    'star-intensity': 0,
  });
  return true;
}
