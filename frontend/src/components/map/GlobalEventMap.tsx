import React, { useState, useMemo, useRef, useCallback } from 'react';
import { Activity, CircleDot } from 'lucide-react';
import Map, { Layer, NavigationControl, Source } from 'react-map-gl/mapbox';
import type { MapRef, MapMouseEvent } from 'react-map-gl/mapbox';
import type { Feature, FeatureCollection, Point } from 'geojson';
import { useQuery } from '@tanstack/react-query';
import { useStore } from '../../store/useStore';
import { apiService } from '../../services/api';
import type { MapAggregation, Event } from '../../types';
import {
  eventCirclePaint,
  heatmapPaint,
  mapPalette,
  ringPaint,
  tuneBasemap,
  volumeCirclePaint,
} from '../../lib/mapStyle';
import { Segmented } from '../ui/Segmented';
import { MapLegend } from './MapLegend';
import { MapUnavailable } from './MapUnavailable';

type BBox = { n: number; s: number; e: number; w: number };
type PointCollection = FeatureCollection<Point>;
/** Detail rows may still carry raw GDELT column names. */
type RawEvent = Event & {
  ActionGeo_Long?: number;
  ActionGeo_Lat?: number;
  NumMentions?: number;
  GLOBALEVENTID?: number;
};

const MAPBOX_ACCESS_TOKEN = import.meta.env.VITE_MAPBOX_ACCESS_TOKEN;
const HAS_MAPBOX_TOKEN =
  typeof MAPBOX_ACCESS_TOKEN === 'string' && MAPBOX_ACCESS_TOKEN.trim().length > 0;
const DETAIL_ZOOM_THRESHOLD = 9;

// ── Snap helpers ──────────────────────────────────────────────────────────────
// Round zoom to 1 decimal place. At low zoom (aggregated) this means the query
// key only changes when grid_precision would change (every ~2 zoom levels in
// practice). At high zoom (detailed) a 0.1 step is fine because the BBOX
// filtering already limits the result set.
function snapZoom(zoom: number): number {
  return Math.round(zoom * 10) / 10;
}

// Snap BBOX coordinates to a grid so that small pans don't bust the React
// Query cache. The grid size is zoom-adaptive:
//   - Low zoom (world view): 5° grid  → ~500 km steps, rarely changes
//   - Mid zoom (country view): 1° grid → ~100 km steps
//   - High zoom (city view): 0.1° grid → ~10 km steps
function snapBBox(
  bbox: { n: number; s: number; e: number; w: number },
  zoom: number
): { n: number; s: number; e: number; w: number } {
  const step = zoom < 4 ? 5 : zoom < 8 ? 1 : zoom < 11 ? 0.2 : 0.05;
  return {
    n: Math.ceil(bbox.n / step) * step,
    s: Math.floor(bbox.s / step) * step,
    e: Math.ceil(bbox.e / step) * step,
    w: Math.floor(bbox.w / step) * step,
  };
}

const isValidBBox = (bbox: BBox) => !Object.values(bbox).some((value) => Number.isNaN(value));

export const GlobalEventMap: React.FC<{ themeCategory?: string | null }> = ({ themeCategory }) => {
  const {
    viewState,
    setViewState,
    dateRange,
    eventRootCodes,
    geoFilter,
    setSelectedEvent,
    setSelectedCountry,
    selectedEventId,
    mapMode,
    setMapMode,
    dateWindowReady,
    isDarkTheme,
  } = useStore();

  const mapRef = useRef<MapRef>(null);
  const [mapBBox, setMapBBox] = useState({ n: 90, s: -90, e: 180, w: -180 });

  const updateBBox = useCallback(() => {
    const map = mapRef.current?.getMap();
    if (!map) return;
    const bounds = map.getBounds();
    if (!bounds) return;
    const next = {
      w: bounds.getWest(),
      s: bounds.getSouth(),
      e: bounds.getEast(),
      n: bounds.getNorth(),
    };
    if (isValidBBox(next)) setMapBBox(next);
  }, []);

  // ── Snapped query parameters ───────────────────────────────────────────────
  // These are what goes into the React Query cache key. Snapping means many
  // slightly-different viewports resolve to the same cache entry.
  const queryZoom = snapZoom(viewState.zoom);
  const queryBBox = snapBBox(mapBBox, queryZoom);

  const { data: mapResponse, isLoading, isFetching, isError, error } = useQuery({
    queryKey: ['map-data', queryBBox, queryZoom, dateRange, eventRootCodes, geoFilter, themeCategory],
    queryFn: async ({ signal }) => {
      if (!isValidBBox(queryBBox))
        return { zoom: queryZoom, is_aggregated: true, count: 0, data: [] };
      return apiService.getMapData(
        queryBBox,
        queryZoom,
        dateRange[0],
        dateRange[1],
        eventRootCodes,
        geoFilter,
        themeCategory,
        signal
      );
    },
    enabled: dateWindowReady,
    staleTime: 1000 * 60 * 2,   // 2 minutes — aggregated data doesn't change mid-session
    gcTime:   1000 * 60 * 10,   // keep in memory for 10 minutes so back-navigation is free
    placeholderData: (prev) => prev,  // keep showing last result while new one loads
  });

  const anomalyQuery = useQuery({
    queryKey: ['anomalies'],
    queryFn: () => apiService.getAnomalies(),
    refetchInterval: 300_000,
  });

  // --- Low-zoom overlay: fetch detailed events even when map is aggregated ---
  const popularOverlayQuery = useQuery({
    queryKey: ['popular-overlay', queryBBox, dateRange, eventRootCodes, geoFilter, themeCategory],
    queryFn: async ({ signal }) => {
      if (!isValidBBox(queryBBox))
        return { zoom: queryZoom, is_aggregated: false, count: 0, data: [] };
      // Force a detail-mode fetch by using DETAIL_ZOOM_THRESHOLD + small epsilon
      return apiService.getMapData(
        queryBBox,
        DETAIL_ZOOM_THRESHOLD + 0.1,
        dateRange[0],
        dateRange[1],
        eventRootCodes,
        geoFilter,
        themeCategory,
        signal
      );
    },
    // Enable when the map is aggregated OR when the special "POPULAR_NEWS"
    // theme is active (set by selecting the Popular category in the UI).
    enabled: dateWindowReady && (Boolean(mapResponse?.is_aggregated) || themeCategory === 'POPULAR_NEWS'),
    staleTime: 1000 * 60 * 5,
    placeholderData: (prev) => prev,
  });

  const anomalyGeoJson = useMemo<PointCollection | null>(() => {
    if (!anomalyQuery.data?.data || !mapResponse?.is_aggregated) return null;
    const anomalies = anomalyQuery.data.data;
    const aggData = mapResponse.data as MapAggregation[];
    
    // One marker per flagged country, on its busiest area.
    const busiest = new globalThis.Map<string, MapAggregation>();
    for (const area of aggData) {
      const code = area.country_code;
      if (!code || !anomalies[code]?.is_anomaly) continue;
      const best = busiest.get(code);
      if (!best || area.intensity > best.intensity) busiest.set(code, area);
    }
    const anomalousFeatures = [...busiest.values()].map((d): Feature<Point> => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [d.lon, d.lat] },
      properties: { country_code: d.country_code, reason: anomalies[d.country_code!].reason },
    }));

    if (anomalousFeatures.length === 0) return null;

    return {
      type: 'FeatureCollection',
      features: anomalousFeatures,
    };
  }, [anomalyQuery.data, mapResponse]);

  const aggregatedGeoJson = useMemo<PointCollection | null>(() => {
    if (!mapResponse?.is_aggregated || mapResponse.count === 0) return null;
    const aggData = mapResponse.data as MapAggregation[];
    return {
      type: 'FeatureCollection',
      features: aggData.map(
        (d): Feature<Point> => ({
          type: 'Feature',
          geometry: { type: 'Point', coordinates: [d.lon, d.lat] },
          properties: { 
            intensity: d.intensity,
            country_code: d.country_code 
          },
        })
      ),
    };
  }, [mapResponse]);

  const popularOverlayGeoJson = useMemo<PointCollection | null>(() => {
    const src = popularOverlayQuery.data;
    if (!src || !src.data || (src.count || 0) === 0) return null;
    const eventData = src.data as RawEvent[];
    const popular = eventData.filter(d => {
      const mentions = Number(d.num_mentions ?? d.NumMentions ?? 0);
      return mentions > 10;
    });
    if (popular.length === 0) return null;
    return {
      type: 'FeatureCollection',
      features: popular.map(
        (d): Feature<Point> => ({
          type: 'Feature',
          geometry: { type: 'Point', coordinates: [d.lon ?? d.ActionGeo_Long ?? 0, d.lat ?? d.ActionGeo_Lat ?? 0] },
          properties: {
            ...d,
            global_event_id: Number(d.global_event_id ?? d.GLOBALEVENTID),
            num_mentions: Number(d.num_mentions ?? d.NumMentions ?? 0),
          },
        })
      ),
    };
  }, [popularOverlayQuery.data]);

  const detailedGeoJson = useMemo<PointCollection | null>(() => {
    if (!mapResponse || mapResponse.is_aggregated || mapResponse.count === 0) return null;
    const eventData = mapResponse.data as RawEvent[];
    return {
      type: 'FeatureCollection',
      features: eventData.map(
        (d): Feature<Point> => ({
          type: 'Feature',
          geometry: { type: 'Point', coordinates: [d.lon ?? d.ActionGeo_Long ?? 0, d.lat ?? d.ActionGeo_Lat ?? 0] },
          properties: { 
            ...d,
            // Mapbox requires strings for property IDs in some contexts, 
            // but we need the raw number for our logic.
            global_event_id: Number(d.global_event_id)
          },
        })
      ),
    };
  }, [mapResponse]);

  const showOnlyPopular = themeCategory === 'POPULAR_NEWS';

  const onMapClick = (evt: MapMouseEvent) => {
    // 1. Individual events (detailed view) — include popular overlay layer
    const eventFeature = evt.features?.find((f) => {
      const id = f.layer?.id;
      return id === 'events-layer' || id === 'popular-layer';
    });
    if (eventFeature && eventFeature.properties) {
      const eventId = Number(eventFeature.properties.global_event_id);
      const originalEvent = (mapResponse?.data as Event[])?.find(e => Number(e.global_event_id) === eventId);
      if (originalEvent) {
        setSelectedEvent(originalEvent);
        return;
      }

      // Fallback to clicked feature properties when a refresh races the click.
      const clickedGeometry = eventFeature.geometry as Point;
      const [lon, lat] = clickedGeometry.coordinates;
      setSelectedEvent({
        global_event_id: eventId,
        sql_date: String(eventFeature.properties.sql_date || ''),
        lat: Number(eventFeature.properties.lat ?? lat),
        lon: Number(eventFeature.properties.lon ?? lon),
        action_geo_country_code: eventFeature.properties.action_geo_country_code || undefined,
        action_geo_lat: eventFeature.properties.action_geo_lat !== undefined ? Number(eventFeature.properties.action_geo_lat) : undefined,
        action_geo_long: eventFeature.properties.action_geo_long !== undefined ? Number(eventFeature.properties.action_geo_long) : undefined,
        actor1_country_code: eventFeature.properties.actor1_country_code || undefined,
        actor2_country_code: eventFeature.properties.actor2_country_code || undefined,
        event_root_code: eventFeature.properties.event_root_code || undefined,
        goldstein_scale: eventFeature.properties.goldstein_scale !== undefined ? Number(eventFeature.properties.goldstein_scale) : undefined,
        num_mentions: Number(eventFeature.properties.num_mentions ?? 0),
        num_sources: eventFeature.properties.num_sources !== undefined ? Number(eventFeature.properties.num_sources) : undefined,
        avg_tone: eventFeature.properties.avg_tone !== undefined ? Number(eventFeature.properties.avg_tone) : undefined,
        source_url: eventFeature.properties.source_url || undefined,
        actor1_type: eventFeature.properties.actor1_type || undefined,
        actor2_type: eventFeature.properties.actor2_type || undefined,
        themes: Array.isArray(eventFeature.properties.themes) ? eventFeature.properties.themes : undefined,
        persons: Array.isArray(eventFeature.properties.persons) ? eventFeature.properties.persons : undefined,
        organizations: Array.isArray(eventFeature.properties.organizations) ? eventFeature.properties.organizations : undefined,
        mentions_count: eventFeature.properties.mentions_count !== undefined ? Number(eventFeature.properties.mentions_count) : undefined,
        avg_confidence: eventFeature.properties.avg_confidence !== undefined ? Number(eventFeature.properties.avg_confidence) : undefined,
      });
      return;
    }

    // 2. Aggregate bins (drill-down)
    const aggregateFeature = evt.features?.find((f) => f.layer?.id === 'agg-circle-layer');
    if (aggregateFeature && aggregateFeature.properties) {
      const props = aggregateFeature.properties;
      const aggregatePoint = aggregateFeature.geometry as Point;
      const [longitude, latitude] = aggregatePoint.coordinates;
      
      setSelectedEvent(null); // clear first
      if (props.country_code) {
        setSelectedCountry(props.country_code); // then set country
      }

      const nextZoom = Math.max(viewState.zoom + 2, DETAIL_ZOOM_THRESHOLD + 0.2);
      setViewState({
        ...viewState,
        longitude,
        latitude,
        zoom: nextZoom,
      });
      return;
    }
  };

  const tuneStyle = () => {
    const map = mapRef.current?.getMap();
    if (map?.isStyleLoaded()) tuneBasemap(map, isDarkTheme);
  };

  if (!HAS_MAPBOX_TOKEN) return <MapUnavailable />;

  const palette = mapPalette(isDarkTheme);
  const busy = isLoading || isFetching;
  const showPopular = showOnlyPopular || mapMode === 'clusters';

  return (
    <div className="relative size-full [--map-inset:20px]">
      {busy && (
        <div className="absolute inset-x-0 top-0 z-20 h-0.5 overflow-hidden" role="progressbar" aria-label="Loading events">
          <div className="h-full w-1/3 animate-sweep bg-accent" />
        </div>
      )}

      <Map
        ref={mapRef}
        {...viewState}
        onMove={(evt) => setViewState(evt.viewState)}
        onLoad={updateBBox}
        onMoveEnd={updateBBox}
        onClick={onMapClick}
        onStyleData={tuneStyle}
        interactiveLayerIds={['agg-circle-layer', 'events-layer', 'popular-layer']}
        mapboxAccessToken={MAPBOX_ACCESS_TOKEN}
        mapStyle={palette.style}
        logoPosition="bottom-right"
        style={{ width: '100%', height: '100%' }}
      >
        <NavigationControl position="top-right" showCompass={false} />

        {aggregatedGeoJson && (
          <Source id="agg-source" type="geojson" data={aggregatedGeoJson}>
            <Layer
              id="agg-heatmap-layer"
              type="heatmap"
              layout={{ visibility: !showOnlyPopular && mapMode === 'heatmap' ? 'visible' : 'none' }}
              paint={heatmapPaint(isDarkTheme)}
            />
            <Layer
              id="agg-circle-layer"
              type="circle"
              layout={{ visibility: !showOnlyPopular && mapMode === 'clusters' ? 'visible' : 'none', 'circle-sort-key': ['-', ['get', 'intensity']] }}
              paint={volumeCirclePaint(isDarkTheme)}
            />
          </Source>
        )}

        {anomalyGeoJson && (
          <Source id="anomaly-source" type="geojson" data={anomalyGeoJson}>
            <Layer id="anomaly-layer" type="circle" paint={ringPaint(palette.caution, 26, 9)} />
          </Source>
        )}

        {detailedGeoJson && !showOnlyPopular && (
          <Source id="events-source" type="geojson" data={detailedGeoJson}>
            <Layer id="events-layer" type="circle" paint={eventCirclePaint(isDarkTheme, selectedEventId)} />
          </Source>
        )}

        {/* Widely covered events, drawn over both the area counts and single events. */}
        {popularOverlayGeoJson && (
          <Source id="popular-overlay-source" type="geojson" data={popularOverlayGeoJson}>
            <Layer
              id="popular-layer"
              type="circle"
              layout={{ visibility: showPopular ? 'visible' : 'none' }}
              paint={ringPaint(palette.ink, 16, 4)}
            />
          </Source>
        )}
      </Map>

      <Segmented
        label="Map style"
        className="absolute top-5 left-5 z-10"
        value={mapMode}
        onChange={setMapMode}
        options={[
          { value: 'heatmap', label: 'Heatmap', icon: <Activity size={14} /> },
          { value: 'clusters', label: 'Points', icon: <CircleDot size={14} /> },
        ]}
      />

      {isError ? (
        <MapNotice>
          The map data didn’t load{error instanceof Error ? `: ${error.message}` : ''}. Move the map to try again.
        </MapNotice>
      ) : (
        mapResponse?.count === 0 && !busy && <MapNotice>No events here. Zoom out or widen the date range.</MapNotice>
      )}

      <MapLegend
        isAggregated={mapResponse?.is_aggregated ?? true}
        points={mapResponse?.count ?? 0}
        hasAnomalies={!!anomalyGeoJson}
      />
    </div>
  );
};

const MapNotice = ({ children }: { children: React.ReactNode }) => (
  <p
    role="status"
    className="absolute top-5 left-1/2 z-10 -translate-x-1/2 rounded-control border border-line-strong bg-panel px-3.5 py-2 text-ui text-ink-2"
  >
    {children}
  </p>
);
