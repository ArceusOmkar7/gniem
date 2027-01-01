import type { Feature, FeatureCollection, LineString, Point } from 'geojson';

import type { CountryBubble } from '../hooks/useCountryBubbles';
import { UNUSUAL_RING, countryRadius } from './mapStyle';

/*
 * Mapbox can neither push circles apart nor keep labels clear of them, so both
 * happen here, in pixels at the current zoom, and go back out as coordinates.
 */

type Pixel = { x: number; y: number };
type Box = { left: number; right: number; top: number; bottom: number };
type Label = { name: string; anchor: 'left' | 'right' | 'center'; unusual: boolean };
type Leader = { unusual: boolean };

const TILE = 512;
const GAP = 4;
const ITERATIONS = 90;
/** Pull towards the true position on every step, so bubbles only move as far as they must. */
const HOME_PULL = 0.04;

const RETRIES = 24;
/** A missing name is as bad as this many pixels of leader line. */
const MISSED_COST = 70;

const LINE_HEIGHT = 14;
const CHAR_WIDTH = 6.4;
const LABEL_GAP = 6;
/** How far from its bubble a label may sit. Past the first distance it gets a leader line. */
const DISTANCES = [0, 12, 22, 34, 46];
const DIRECTIONS = [0, 180, 90, 270, 45, 135, 315, 225, 20, 160, 200, 340, 65, 115, 245, 295].map((degrees) => (degrees * Math.PI) / 180);

const LEFT_FIRST = DIRECTIONS.map((angle) => Math.PI - angle);

/** Lon/lat to screen pixels and back. Both map shapes lay out on what is actually seen. */
export type Projection = {
  to: (lngLat: number[]) => Pixel;
  from: (pixel: Pixel) => [number, number];
  /** False for places on the far side of a globe, or so close to its edge that marks pile up. */
  shows: (lngLat: number[]) => boolean;
};

const RAD = Math.PI / 180;

export function flatProjection(zoom: number): Projection {
  const size = TILE * 2 ** zoom;
  return {
    to: ([lon, lat]) => {
      const sin = Math.sin(lat * RAD);
      return { x: ((lon + 180) / 360) * size, y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * size };
    },
    from: ({ x, y }) => [(x / size) * 360 - 180, Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / size))) / RAD],
    shows: () => true,
  };
}

const GLOBE_LIMIT = Math.cos(66 * RAD);

export function globeProjection(zoom: number, [lon0, lat0]: [number, number]): Projection {
  const radius = (TILE * 2 ** zoom) / (2 * Math.PI) / Math.cos(lat0 * RAD);
  const sin0 = Math.sin(lat0 * RAD);
  const cos0 = Math.cos(lat0 * RAD);
  const depth = ([lon, lat]: number[]) =>
    sin0 * Math.sin(lat * RAD) + cos0 * Math.cos(lat * RAD) * Math.cos((lon - lon0) * RAD);
  return {
    to: ([lon, lat]) => ({
      x: radius * Math.cos(lat * RAD) * Math.sin((lon - lon0) * RAD),
      y: -radius * (cos0 * Math.sin(lat * RAD) - sin0 * Math.cos(lat * RAD) * Math.cos((lon - lon0) * RAD)),
    }),
    from: (pixel) => {
      const x = pixel.x / radius;
      const y = -pixel.y / radius;
      const rho = Math.min(Math.hypot(x, y), 0.999);
      if (rho === 0) return [lon0, lat0];
      const c = Math.asin(rho);
      const lat = Math.asin(Math.cos(c) * sin0 + (y * Math.sin(c) * cos0) / rho);
      const lon = Math.atan2(x * Math.sin(c), rho * cos0 * Math.cos(c) - y * sin0 * Math.sin(c));
      return [lon0 + lon / RAD, lat / RAD];
    },
    shows: (lngLat) => depth(lngLat) > GLOBE_LIMIT,
  };
}

const line = (from: Pixel, to: Pixel, map: Projection, unusual: boolean): Feature<LineString, Leader> => ({
  type: 'Feature',
  geometry: { type: 'LineString', coordinates: [map.from(from), map.from(to)] },
  properties: { unusual },
});

const boxesOverlap = (a: Box, b: Box) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

const boxHitsCircle = (box: Box, circle: Pixel & { r: number }, clearance: number) => {
  const dx = circle.x - Math.max(box.left, Math.min(circle.x, box.right));
  const dy = circle.y - Math.max(box.top, Math.min(circle.y, box.bottom));
  return dx * dx + dy * dy < (circle.r + clearance) ** 2;
};

/** Shortest distance from a point to a segment. */
const distanceToSegment = (p: Pixel, a: Pixel, b: Pixel) => {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
};

/** Good enough for short leaders: samples the segment every few pixels. */
const segmentHitsBox = (a: Pixel, b: Pixel, box: Box) => {
  const steps = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 3);
  for (let i = 0; i <= steps; i++) {
    const x = a.x + ((b.x - a.x) * i) / steps;
    const y = a.y + ((b.y - a.y) * i) / steps;
    if (x > box.left && x < box.right && y > box.top && y < box.bottom) return true;
  }
  return false;
};

const side = (a: Pixel, b: Pixel, p: Pixel) => Math.sign((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x));
const segmentsCross = (a: Pixel, b: Pixel, c: Pixel, d: Pixel) =>
  side(a, b, c) !== side(a, b, d) && side(c, d, a) !== side(c, d, b);

/** Threat first, then unusual activity, then volume. */
const priority = ({ score, total, unusual }: CountryBubble) =>
  Math.max(score ?? 0, unusual ? 51 : 0) * 100 + Math.sqrt(total);

/** West, south, east, north. */
export type Bounds = [number, number, number, number];

const standsOut = ({ score, unusual }: CountryBubble) => (score ?? 0) > 50 || unusual;

/**
 * The middle of countries so large that their events sit far from it (most
 * Canadian events hug the US border). Keyed by GDELT's FIPS codes.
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

/** An overlay corner, in pixels, that bubbles and names keep out of. */
export type Reserved = { corner: 'top-left' | 'bottom-left'; width: number; height: number };

/** A label must be clearly closer to its own bubble than to any other. */
const CLEARANCE = 10;
const CLEARANCE_WITH_LEADER = 10;

/**
 * @param zoom sizes the bubbles; `map` decides where they go.
 */
export function layoutBubbles(
  data: FeatureCollection<Point, CountryBubble>,
  map: Projection,
  zoom: number,
  {
    bounds,
    reserved = [],
    namesOnly = false,
  }: { bounds?: Bounds; reserved?: Reserved[]; namesOnly?: boolean } = {}
) {
  // Labels stay inside the frame when the caller knows what it is.
  const topLeft = bounds && map.to([bounds[0], bounds[3]]);
  const bottomRight = bounds && map.to([bounds[2], bounds[1]]);
  const leavesFrame = (box: Box) =>
    !!topLeft &&
    !!bottomRight &&
    (box.left < topLeft.x + 4 || box.right > bottomRight.x - 4 || box.top < topLeft.y + 4 || box.bottom > bottomRight.y - 4);

  const corners: Box[] =
    topLeft && bottomRight
      ? reserved.map(({ corner, width, height }) => ({
          left: topLeft.x,
          right: topLeft.x + width,
          top: corner === 'top-left' ? topLeft.y : bottomRight.y - height,
          bottom: corner === 'top-left' ? topLeft.y + height : bottomRight.y,
        }))
      : [];
  const covered = ({ x, y }: Pixel) =>
    corners.some((box) => x > box.left && x < box.right && y > box.top && y < box.bottom);

  const nodes = data.features
    .map((feature) => {
      // Over a heatmap a name marks the country, not where its events happen to cluster.
      const middle = namesOnly && MIDDLES[feature.properties.code];
      return middle ? { ...feature, geometry: { ...feature.geometry, coordinates: middle } } : feature;
    })
    .filter(({ geometry }) => map.shows(geometry.coordinates) && !covered(map.to(geometry.coordinates)))
    .map((feature) => {
      const home = map.to(feature.geometry.coordinates);
      const { total, unusual } = feature.properties;
      const r = namesOnly ? 3 : countryRadius(total, zoom) + (unusual ? UNUSUAL_RING : 0);
      return { props: feature.properties, home, ...home, r };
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
        // The heavier bubble gives way less.
        const share = (b.r * b.r) / (a.r * a.r + b.r * b.r);
        a.x -= (dx / distance) * overlap * share;
        a.y -= (dy / distance) * overlap * share;
        b.x += (dx / distance) * overlap * (1 - share);
        b.y += (dy / distance) * overlap * (1 - share);
      }
    }
    if (step < ITERATIONS - 25) {
      for (const node of nodes) {
        node.x += (node.home.x - node.x) * HOME_PULL;
        node.y += (node.home.y - node.y) * HOME_PULL;
      }
    }
  }

  type Node = (typeof nodes)[number];
  const place = (order: Node[], directions: number[]) => {
    const leaders: Feature<LineString, Leader>[] = [];
    // Mapbox's attribution button occupies the bottom-right corner.
    const placed: Box[] = bottomRight
      ? [{ left: bottomRight.x - 36, right: bottomRight.x, top: bottomRight.y - 36, bottom: bottomRight.y }]
      : [];
    placed.push(...corners);
    const drawn: [Pixel, Pixel][] = [];
    const labels: Feature<Point, Label>[] = [];
    const missed: Node[] = [];

    for (const node of order) {
      const width = node.props.name.length * CHAR_WIDTH;

      // A marker outside the frame needs no name, and its line would lead nowhere.
      if (leavesFrame({ left: node.x, right: node.x, top: node.y, bottom: node.y })) continue;

      const before = labels.length;
      placement: for (const distance of DISTANCES) {
        for (const angle of directions) {
          const cos = Math.cos(angle);
          const reach = node.r + LABEL_GAP + distance;
          const at = {
            x: node.x + cos * reach,
            y: node.y + Math.sin(angle) * (reach + (Math.abs(cos) < 0.1 ? LINE_HEIGHT / 2 - 2 : 0)),
          };
          const anchor = cos > 0.1 ? 'left' : cos < -0.1 ? 'right' : 'center';
          const left = anchor === 'left' ? at.x : anchor === 'right' ? at.x - width : at.x - width / 2;
          const box = { left, right: left + width, top: at.y - LINE_HEIGHT / 2, bottom: at.y + LINE_HEIGHT / 2 };
          if (leavesFrame(box)) continue;
          if (placed.some((other) => boxesOverlap(box, other)) || nodes.some((other) => other !== node && boxHitsCircle(box, other, distance ? CLEARANCE_WITH_LEADER : CLEARANCE)))
            continue;
          if (drawn.some(([from, to]) => segmentHitsBox(from, to, box))) continue;

          const edge = { x: node.x + cos * node.r, y: node.y + Math.sin(angle) * node.r };
          const end = { x: node.x + cos * (reach - 2), y: node.y + Math.sin(angle) * (reach - 2) };
          if (distance > 0) {
            // A line may not touch anything that belongs to another country.
            if (nodes.some((other) => other !== node && distanceToSegment(other, edge, end) < other.r + 2)) continue;
            if (placed.some((other) => segmentHitsBox(edge, end, other))) continue;
            if (drawn.some(([from, to]) => segmentsCross(edge, end, from, to))) continue;
          }

          placed.push(box);
          labels.push({
            type: 'Feature',
            geometry: { type: 'Point', coordinates: map.from(at) },
            properties: { name: node.props.name, anchor, unusual: node.props.unusual },
          });
          if (distance > 0) {
            drawn.push([edge, end]);
            leaders.push(line(edge, end, map, node.props.unusual));
          }
          break placement;
        }
      }
      if (labels.length === before) missed.push(node);
    }
    const length = drawn.reduce((sum, [from, to]) => sum + Math.hypot(to.x - from.x, to.y - from.y), 0);
    return { labels, leaders, missed, cost: missed.reduce((sum, { props }) => sum + (standsOut(props) ? 4 : 1) * MISSED_COST, length) };
  };

  // A name that found no room goes first on the next try; the tidiest map wins.
  let order = [...nodes].sort((a, b) => priority(b.props) - priority(a.props));
  let best = place(order, DIRECTIONS);
  let missed = best.missed;
  for (let attempt = 0; attempt < RETRIES && missed.length > 0; attempt++) {
    const failed = missed;
    order = [...failed, ...order.filter((node) => !failed.includes(node))];
    const next = place(order, attempt % 2 ? DIRECTIONS : LEFT_FIRST);
    if (next.cost < best.cost) best = next;
    missed = next.missed;
  }
  const { labels, leaders } = best;

  const collection = <F extends Feature>(features: F[]) => ({ type: 'FeatureCollection' as const, features });
  return {
    bubbles: collection(
      nodes.map((node): Feature<Point, CountryBubble> => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: map.from(node) },
        properties: node.props,
      }))
    ),
    labels: collection(labels),
    leaders: collection(leaders),
  };
}
