import type { Feature, FeatureCollection, LineString, Point } from 'geojson';

import type { CountryBubble } from '../hooks/useCountryBubbles';
import { UNUSUAL_RING, countryRadius } from './mapStyle';

/*
 * Mapbox can neither push circles apart nor keep labels clear of them, so both
 * happen here, in pixels at the current zoom, and go back out as coordinates.
 */

type Pixel = { x: number; y: number };
type Box = { left: number; right: number; top: number; bottom: number };
type Label = { name: string; anchor: 'left' | 'right' | 'center' };

const TILE = 512;
const GAP = 3;
const ITERATIONS = 90;
/** Pull towards the true position on every step, so bubbles only move as far as they must. */
const HOME_PULL = 0.04;

const LINE_HEIGHT = 14;
const CHAR_WIDTH = 6.7;
const LABEL_GAP = 5;
/** How far from its bubble a label may sit. Past the first distance it gets a leader line. */
const DISTANCES = [0, 14, 28, 44, 62];
const DIRECTIONS = [0, 180, 90, 270, 45, 135, 315, 225, 20, 160, 200, 340, 65, 115, 245, 295].map((degrees) => (degrees * Math.PI) / 180);

const toPixels = ([lon, lat]: number[], size: number): Pixel => {
  const sin = Math.sin((lat * Math.PI) / 180);
  return { x: ((lon + 180) / 360) * size, y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * size };
};

const toLngLat = ({ x, y }: Pixel, size: number): [number, number] => [
  (x / size) * 360 - 180,
  (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / size))) * 180) / Math.PI,
];

const line = (from: Pixel, to: Pixel, size: number): Feature<LineString> => ({
  type: 'Feature',
  geometry: { type: 'LineString', coordinates: [toLngLat(from, size), toLngLat(to, size)] },
  properties: {},
});

const boxesOverlap = (a: Box, b: Box) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

const boxHitsCircle = (box: Box, circle: Pixel & { r: number }) => {
  const dx = circle.x - Math.max(box.left, Math.min(circle.x, box.right));
  const dy = circle.y - Math.max(box.top, Math.min(circle.y, box.bottom));
  return dx * dx + dy * dy < (circle.r + 1) ** 2;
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

/** Threat decides first, volume second. */
const priority = ({ score, total }: CountryBubble) => (score ?? 0) * 100 + Math.sqrt(total);

/**
 * @param minLabelScore below this threat score a country keeps its bubble but not
 *   its name; used where there is only room for the ones that matter most.
 */
export function layoutBubbles(data: FeatureCollection<Point, CountryBubble>, zoom: number, minLabelScore = 0) {
  const size = TILE * 2 ** zoom;
  const nodes = data.features.map((feature) => {
    const home = toPixels(feature.geometry.coordinates, size);
    const { total, unusual } = feature.properties;
    return { props: feature.properties, home, ...home, r: countryRadius(total, zoom) + (unusual ? UNUSUAL_RING : 0) };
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

  const leaders: Feature<LineString>[] = [];
  const placed: Box[] = [];
  const drawn: [Pixel, Pixel][] = [];
  const labels: Feature<Point, Label>[] = [];

  for (const node of [...nodes].sort((a, b) => priority(b.props) - priority(a.props))) {
    if ((node.props.score ?? 0) < minLabelScore) continue;
    const width = node.props.name.length * CHAR_WIDTH;

    placement: for (const distance of DISTANCES) {
      for (const angle of DIRECTIONS) {
        const cos = Math.cos(angle);
        const reach = node.r + LABEL_GAP + distance;
        const at = {
          x: node.x + cos * reach,
          y: node.y + Math.sin(angle) * (reach + (Math.abs(cos) < 0.1 ? LINE_HEIGHT / 2 - 2 : 0)),
        };
        const anchor = cos > 0.1 ? 'left' : cos < -0.1 ? 'right' : 'center';
        const left = anchor === 'left' ? at.x : anchor === 'right' ? at.x - width : at.x - width / 2;
        const box = { left, right: left + width, top: at.y - LINE_HEIGHT / 2, bottom: at.y + LINE_HEIGHT / 2 };
        if (box.left < 2 || box.right > size - 2) continue;
        if (placed.some((other) => boxesOverlap(box, other)) || nodes.some((other) => boxHitsCircle(box, other))) continue;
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
          geometry: { type: 'Point', coordinates: toLngLat(at, size) },
          properties: { name: node.props.name, anchor },
        });
        if (distance > 0) {
          drawn.push([edge, end]);
          leaders.push(line(edge, end, size));
        }
        break placement;
      }
    }
  }

  const collection = <F extends Feature>(features: F[]) => ({ type: 'FeatureCollection' as const, features });
  return {
    bubbles: collection(
      nodes.map((node): Feature<Point, CountryBubble> => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: toLngLat(node, size) },
        properties: node.props,
      }))
    ),
    labels: collection(labels),
    leaders: collection(leaders),
  };
}
