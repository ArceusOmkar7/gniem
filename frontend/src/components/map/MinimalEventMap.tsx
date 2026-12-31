import { useCallback, useMemo, useRef, useState } from 'react';
import Map, { Layer, NavigationControl, Source } from 'react-map-gl/mapbox';
import type { MapRef, ViewState } from 'react-map-gl/mapbox';
import type { FeatureCollection, Point } from 'geojson';
import { useQuery } from '@tanstack/react-query';
import { Maximize2 } from 'lucide-react';

import { useStore } from '../../store/useStore';
import { apiService } from '../../services/api';
import { heatmapPaint, mapPalette, rampGradient, tuneBasemap } from '../../lib/mapStyle';
import type { Event, MapAggregation } from '../../types';
import { Panel } from '../ui/Panel';
import { MapUnavailable } from './MapUnavailable';

const TOKEN = import.meta.env.VITE_MAPBOX_ACCESS_TOKEN;
const HAS_TOKEN = typeof TOKEN === 'string' && TOKEN.trim().length > 0;

/** Populated latitudes; Antarctica and the high Arctic would only cost space. */
const WORLD_BOUNDS: [[number, number], [number, number]] = [[-168, -52], [190, 74]];

type MinimalEventMapProps = {
  themeCategory: string | null;
  onExpand: () => void;
  className?: string;
};

export const MinimalEventMap = ({ themeCategory, onExpand, className }: MinimalEventMapProps) => {
  const { setViewState, dateRange, eventRootCodes, geoFilter, dateWindowReady, isDarkTheme } = useStore();
  const mapRef = useRef<MapRef>(null);
  const movedView = useRef<ViewState | null>(null);
  const [viewport, setViewport] = useState({ n: 90, s: -90, e: 180, w: -180, zoom: 1 });

  const syncViewport = useCallback(() => {
    const map = mapRef.current?.getMap();
    const bounds = map?.getBounds();
    if (!map || !bounds) return;
    setViewport({
      w: bounds.getWest(),
      s: bounds.getSouth(),
      e: bounds.getEast(),
      n: bounds.getNorth(),
      zoom: map.getZoom(),
    });
  }, []);

  const { data } = useQuery({
    queryKey: ['minimal-map-data', viewport, dateRange, eventRootCodes, geoFilter, themeCategory],
    queryFn: () =>
      apiService.getMapData(viewport, viewport.zoom, dateRange[0], dateRange[1], eventRootCodes, geoFilter, themeCategory),
    enabled: dateWindowReady && HAS_TOKEN,
    staleTime: 60_000,
    placeholderData: (prev) => prev,
  });

  const geoJson = useMemo<FeatureCollection<Point>>(
    () => ({
      type: 'FeatureCollection',
      features: ((data?.data ?? []) as (MapAggregation | Event)[]).map((d) => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [d.lon, d.lat] },
        properties: { ...d },
      })),
    }),
    [data]
  );

  const tuneStyle = () => {
    const map = mapRef.current?.getMap();
    if (map?.isStyleLoaded()) tuneBasemap(map, isDarkTheme);
  };

  // Carry a panned or zoomed position over to the full map.
  const expand = () => {
    if (movedView.current) setViewState({ ...movedView.current, pitch: 0, bearing: 0 });
    onExpand();
  };

  return (
    <Panel
      title="Where it’s happening"
      className={`overflow-hidden ${className ?? ''}`}
      actions={
        <button type="button" onClick={expand} className="control h-7 px-2.5">
          <Maximize2 size={13} />
          Open map
        </button>
      }
    >
      <div className="relative min-h-0 flex-1 border-t border-line">
        {!HAS_TOKEN ? (
          <MapUnavailable />
        ) : (
          <>
            <Map
              ref={mapRef}
              initialViewState={{ bounds: WORLD_BOUNDS }}
              projection="mercator"
              scrollZoom={false}
              dragRotate={false}
              touchPitch={false}
              onLoad={syncViewport}
              onResize={() => {
                // Keep the whole world in view when the side panel opens, unless it was moved by hand.
                if (!movedView.current) mapRef.current?.fitBounds(WORLD_BOUNDS, { animate: false });
              }}
              onMoveEnd={(event) => {
                // Mapbox also reports container resizes as moves; only count the user's own.
                const cause = event.originalEvent;
                if (cause instanceof UIEvent && cause.type !== 'resize') movedView.current = event.viewState;
                syncViewport();
              }}
              onStyleData={tuneStyle}
              mapboxAccessToken={TOKEN}
              mapStyle={mapPalette(isDarkTheme).style}
              style={{ position: 'absolute', inset: 0 }}
            >
              <NavigationControl position="top-right" showCompass={false} />
              <Source id="minimal-source" type="geojson" data={geoJson}>
                <Layer id="minimal-heat" type="heatmap" paint={heatmapPaint(isDarkTheme)} />
              </Source>
            </Map>
            <div className="pointer-events-none absolute top-3 left-3 flex items-center gap-2 rounded-control border border-line bg-panel px-2.5 py-1.5 text-xs text-ink-3">
              Fewer events
              <span className="h-1.5 w-20 rounded-full" style={{ background: rampGradient(isDarkTheme) }} />
              More
            </div>
          </>
        )}
      </div>
    </Panel>
  );
};
