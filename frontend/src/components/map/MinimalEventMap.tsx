import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Map, { Layer, NavigationControl, Source } from 'react-map-gl/mapbox';
import type { MapRef, ViewState } from 'react-map-gl/mapbox';
import type { FeatureCollection, Point } from 'geojson';
import { useQuery } from '@tanstack/react-query';
import { Globe, Maximize2 } from 'lucide-react';

import { useStore } from '../../store/useStore';
import { apiService } from '../../services/api';
import { heatmapPaint, mapPalette, rampGradient, tuneBasemap } from '../../lib/mapStyle';
import type { Event, MapAggregation } from '../../types';
import { Panel } from '../ui/Panel';
import { MapUnavailable } from './MapUnavailable';
import { SelectedCountry } from './SelectedCountry';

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
  const { selectedCountry, setViewState, dateRange, eventRootCodes, geoFilter, dateWindowReady, isDarkTheme } = useStore();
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

  const [worldFor, setWorldFor] = useState<string | null>(null);
  const focused = !!selectedCountry && worldFor !== selectedCountry;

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
    if (map) tuneBasemap(map, isDarkTheme);
  };

  // Frame the selected country, or the whole world. A hand-moved map is left alone.
  const focus = useMemo<[[number, number], [number, number]]>(() => {
    const areas = ((data?.data ?? []) as MapAggregation[]).filter((d) => d.country_code === selectedCountry);
    if (!focused || areas.length === 0) return WORLD_BOUNDS;
    const lons = areas.map((d) => d.lon);
    const lats = areas.map((d) => d.lat);
    return [
      [Math.min(...lons), Math.min(...lats)],
      [Math.max(...lons), Math.max(...lats)],
    ];
  }, [data, selectedCountry, focused]);

  const frame = useCallback(
    (animate: boolean) => {
      if (movedView.current) return;
      const isWorld = focus === WORLD_BOUNDS;
      mapRef.current?.fitBounds(focus, { padding: isWorld ? 0 : 48, maxZoom: 3.4, duration: animate ? 700 : 0 });
    },
    [focus]
  );

  useEffect(() => {
    movedView.current = null;
  }, [selectedCountry, focused]);
  useEffect(() => {
    frame(true);
  }, [frame]);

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
        <div className="flex gap-2">
          {focused && (
            <button type="button" onClick={() => setWorldFor(selectedCountry)} className="control">
              <Globe size={13} />
              World
            </button>
          )}
          <button type="button" onClick={expand} className="control">
            <Maximize2 size={13} />
            Open map
          </button>
        </div>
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
              renderWorldCopies={false}
              scrollZoom={false}
              dragRotate={false}
              touchPitch={false}
              onLoad={syncViewport}
              onResize={() => requestAnimationFrame(() => frame(false))}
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
              <SelectedCountry />
              <Source id="minimal-source" type="geojson" data={geoJson}>
                <Layer id="minimal-heat" type="heatmap" beforeId="road-label-simple" paint={heatmapPaint(isDarkTheme)} />
              </Source>
            </Map>
            <div className="pointer-events-none absolute top-3 left-3 flex items-center gap-2 rounded-control border border-line bg-panel px-2.5 py-1.5 text-xs text-ink-3">
              <span className="text-ink-2 max-sm:hidden">Local event density</span> Low
              <span className="h-1.5 w-20 rounded-full" style={{ background: rampGradient(isDarkTheme) }} />
              High
            </div>
          </>
        )}
      </div>
    </Panel>
  );
};
