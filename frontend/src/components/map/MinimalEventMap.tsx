import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Map, { AttributionControl, NavigationControl } from 'react-map-gl/mapbox';
import type { MapMouseEvent, MapRef, ViewState } from 'react-map-gl/mapbox';
import { Globe } from 'lucide-react';

import { useCountryBubbles, type CountryBubble } from '../../hooks/useCountryBubbles';
import { useDateWindow } from '../../hooks/useDateWindow';
import { useStore } from '../../store/useStore';
import { COUNTRY_MAX_ZOOM, MAP_FONT, countryRadius, mapPalette, showBaseCountryLabels, tuneBasemap, overviewView } from '../../lib/mapStyle';
import { UnusualMark } from '../ui/UnusualTag';
import { BubbleTooltip, type HoveredBubble } from './BubbleTooltip';
import type { Bounds, Reserved } from '../../lib/layoutBubbles';
import { COUNTRY_BUBBLE_LAYER, CountryBubbles } from './CountryBubbles';
import { MapUnavailable } from './MapUnavailable';
import { SelectedCountry } from './SelectedCountry';

const TOKEN = import.meta.env.VITE_MAPBOX_ACCESS_TOKEN;
const HAS_TOKEN = typeof TOKEN === 'string' && TOKEN.trim().length > 0;
const FOCUS_ZOOM = 3;
/** Overlay corners in px: the key, Mapbox's logo with the size scale, and the whole top strip once a button joins the key. */
const LOGO: Reserved = { corner: 'bottom-left', width: 262, height: 36 };
const KEY: Reserved[] = [{ corner: 'top-left', width: 404, height: 50 }, LOGO];
const STRIP: Reserved[] = [{ corner: 'top-left', width: 4000, height: 50 }, LOGO];

type MinimalEventMapProps = {
  themeCategory: string | null;
  className?: string;
};

export const MinimalEventMap = ({ themeCategory, className = '' }: MinimalEventMapProps) => {
  const { selectedCountry, setSelectedCountry, setSelectedEvent, isDarkTheme } = useStore();
  const bubbles = useCountryBubbles(themeCategory, HAS_TOKEN);
  const { isCurrent } = useDateWindow();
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
    const next: Bounds = [visible.getWest(), visible.getSouth(), visible.getEast(), visible.getNorth()];
    setBounds((prev) => (prev?.every((edge, i) => edge === next[i]) ? prev : next));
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
      if (focused && center) mapRef.current?.easeTo({ center, zoom: FOCUS_ZOOM, offset: [0, 20], duration });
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

  const keys = [
    { label: 'Critical', range: '71+', color: palette.conflict },
    { label: 'Elevated', range: '51+', color: palette.elevated },
    { label: 'Lower', range: '', color: palette.quiet },
  ];

  return (
    <section aria-label="Events per country" className={`relative min-w-0 overflow-hidden ${className}`}>
        {!HAS_TOKEN ? (
          <MapUnavailable />
        ) : (
          <Map
            ref={mapRef}
            initialViewState={{ longitude: 12, latitude: 22, zoom: 1 }}
            projection="mercator"
            renderWorldCopies={false}
            localFontFamily={MAP_FONT}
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
            <NavigationControl position="top-right" showCompass={false} />
            <AttributionControl compact />
            <SelectedCountry />
            <CountryBubbles data={bubbles} zoom={zoom} bounds={bounds} reserved={focused ? STRIP : KEY} />
          </Map>
        )}
        <BubbleTooltip hovered={hovered} />
        {HAS_TOKEN && (
          <p className="absolute bottom-2 left-27 z-10 flex h-7 items-center gap-2.5 text-xs text-ink-2 tabular-nums max-xl:hidden">
            {[100, 1000].map((size) => (
              <span key={size} className="flex items-center gap-1.5">
                <span
                  className="rounded-full"
                  style={{ background: palette.quiet, width: countryRadius(size, zoom) * 2, height: countryRadius(size, zoom) * 2 }}
                />
                {size.toLocaleString()}
              </span>
            ))}
            events
          </p>
        )}
        {focused && (
          <button type="button" onClick={() => setWorldFor(selectedCountry)} className="control absolute top-3 right-14 z-10">
            <Globe size={13} />
            Show the world
          </button>
        )}
        <div className="absolute top-3 left-3 z-10">
          {HAS_TOKEN && (
            <ul className="flex h-8 items-center gap-x-4 rounded-control border border-line bg-panel px-3 text-xs text-ink-2">
              {keys.map((key) => (
                <li key={key.label} className="flex items-center gap-1.5">
                  <span
                    className={`size-2.5 rounded-full ${
                      key.label === 'Critical' ? 'ring-2 ring-ink' : key.label === 'Elevated' ? 'ring-1 ring-ink' : ''
                    }`}
                    style={{ background: key.color }}
                  />
                  {key.label}
                  {key.range && <span className="-ml-0.5 text-ink-3 tabular-nums">{key.range}</span>}
                </li>
              ))}
              {isCurrent && (
                <li className="flex items-center gap-1.5">
                  <UnusualMark />
                  Unusual
                </li>
              )}
            </ul>
          )}
        </div>
    </section>
  );
};
