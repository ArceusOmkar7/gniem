import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Map, { AttributionControl, NavigationControl } from 'react-map-gl/mapbox';
import type { MapMouseEvent, MapRef, ViewState } from 'react-map-gl/mapbox';
import { Globe, Maximize2 } from 'lucide-react';

import { useCountryBubbles, type CountryBubble } from '../../hooks/useCountryBubbles';
import { useStore } from '../../store/useStore';
import { COUNTRY_MAX_ZOOM, countryRadius, mapPalette, showBaseCountryLabels, tuneBasemap, overviewView } from '../../lib/mapStyle';
import { Panel } from '../ui/Panel';
import { UnusualMark } from '../ui/UnusualTag';
import { BubbleTooltip, type HoveredBubble } from './BubbleTooltip';
import type { Bounds } from '../../lib/layoutBubbles';
import { COUNTRY_BUBBLE_LAYER, CountryBubbles } from './CountryBubbles';
import { MapUnavailable } from './MapUnavailable';
import { SelectedCountry } from './SelectedCountry';

const TOKEN = import.meta.env.VITE_MAPBOX_ACCESS_TOKEN;
const HAS_TOKEN = typeof TOKEN === 'string' && TOKEN.trim().length > 0;
const FOCUS_ZOOM = 3;

type MinimalEventMapProps = {
  themeCategory: string | null;
  onExpand: () => void;
  className?: string;
};

export const MinimalEventMap = ({ themeCategory, onExpand, className }: MinimalEventMapProps) => {
  const { selectedCountry, setSelectedCountry, setSelectedEvent, setViewState, isDarkTheme } = useStore();
  const bubbles = useCountryBubbles(themeCategory, HAS_TOKEN);
  const mapRef = useRef<MapRef>(null);
  const movedView = useRef<ViewState | null>(null);
  const [hovered, setHovered] = useState<HoveredBubble | null>(null);
  const [worldFor, setWorldFor] = useState<string | null>(null);
  const [zoom, setZoom] = useState(0.9);
  const [bounds, setBounds] = useState<Bounds>();
  const readView = () => {
    const map = mapRef.current?.getMap();
    const visible = map?.getBounds();
    if (!map || !visible) return;
    setZoom(map.getZoom());
    setBounds([visible.getWest(), visible.getSouth(), visible.getEast(), visible.getNorth()]);
  };
  const palette = mapPalette(isDarkTheme);

  const focused = !!selectedCountry && worldFor !== selectedCountry;
  const center = useMemo(
    () => bubbles.features.find((f) => f.properties.code === selectedCountry)?.geometry.coordinates as
      | [number, number]
      | undefined,
    [bubbles, selectedCountry]
  );

  // Frame the selected country, or the whole world. A hand-moved map is left alone.
  const frame = useCallback(
    (duration: number) => {
      if (movedView.current) return;
      if (focused && center) mapRef.current?.easeTo({ center, zoom: FOCUS_ZOOM, duration });
      else mapRef.current?.easeTo({ ...overviewView(mapRef.current.getContainer().clientWidth), duration });
    },
    [focused, center]
  );
  useEffect(() => {
    movedView.current = null;
    frame(700);
  }, [frame]);

  const tuneStyle = () => {
    const map = mapRef.current?.getMap();
    if (map && tuneBasemap(map, isDarkTheme)) showBaseCountryLabels(map, false);
  };

  const bubbleAt = (event: MapMouseEvent) => event.features?.find((f) => f.layer?.id === COUNTRY_BUBBLE_LAYER);

  const onClick = (event: MapMouseEvent) => {
    const code = bubbleAt(event)?.properties?.code;
    if (!code) return;
    setHovered(null);
    setSelectedEvent(null); // must precede setSelectedCountry
    setSelectedCountry(code);
  };

  const onHover = (event: MapMouseEvent) => {
    const bubble = bubbleAt(event);
    setHovered(bubble?.properties ? { ...(bubble.properties as CountryBubble), x: event.point.x, y: event.point.y } : null);
  };

  // Carry a panned or zoomed position over to the full map.
  const expand = () => {
    if (movedView.current) setViewState({ ...movedView.current, pitch: 0, bearing: 0 });
    onExpand();
  };

  const keys = [
    { label: 'Critical', color: palette.conflict },
    { label: 'Elevated', color: palette.elevated },
    { label: 'Lower', color: palette.quiet },
  ];

  return (
    <Panel
      title="Where it’s happening"
      note="events per country"
      hideNoteOnPhone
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
          <Map
            ref={mapRef}
            initialViewState={{ longitude: 12, latitude: 22, zoom: 1 }}
            projection="mercator"
            renderWorldCopies={false}
            maxZoom={COUNTRY_MAX_ZOOM}
            scrollZoom={false}
            attributionControl={false}
            dragRotate={false}
            touchPitch={false}
            onClick={onClick}
            onMouseMove={onHover}
            onMouseLeave={() => setHovered(null)}
            cursor={hovered ? 'pointer' : undefined}
            interactiveLayerIds={[COUNTRY_BUBBLE_LAYER]}
            onResize={() => requestAnimationFrame(() => frame(0))}
            onLoad={() => {
              frame(0);
              readView();
            }}
            onMoveEnd={(event) => {
              readView();
              // Mapbox also reports container resizes as moves; only count the user's own.
              const cause = event.originalEvent;
              if (cause instanceof UIEvent && cause.type !== 'resize') movedView.current = event.viewState;
            }}
            onStyleData={tuneStyle}
            mapboxAccessToken={TOKEN}
            mapStyle={palette.style}
            style={{ position: 'absolute', inset: 0, background: palette.water }}
          >
            {!focused && <NavigationControl position="top-right" showCompass={false} />}
            <AttributionControl compact />
            <SelectedCountry />
            <CountryBubbles data={bubbles} zoom={zoom} bounds={bounds} />
          </Map>
        )}
        <BubbleTooltip hovered={hovered} />
      </div>
      {HAS_TOKEN && (
        <ul className="flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-line px-5 py-2.5 text-xs text-ink-2">
          {keys.map((key) => (
            <li key={key.label} className="flex items-center gap-2">
              <span
                className={`size-2.5 rounded-full ${key.label === 'Critical' ? 'ring-1 ring-ink' : ''}`}
                style={{ background: key.color }}
              />
              {key.label}
              <span className="-ml-1 max-sm:hidden">threat</span>
            </li>
          ))}
          <li className="flex items-center gap-2">
            <UnusualMark />
            Unusual
          </li>
          <li className="flex items-center gap-3 text-ink-3 tabular-nums sm:ml-auto">
            {[100, 2500].map((size) => (
              <span key={size} className="flex items-center gap-1.5">
                <span
                  className="rounded-full"
                  style={{ background: palette.quiet, width: countryRadius(size, Math.min(zoom, 1.2)) * 2, height: countryRadius(size, Math.min(zoom, 1.2)) * 2 }}
                />
                {size.toLocaleString()}
              </span>
            ))}
          </li>
        </ul>
      )}
    </Panel>
  );
};

