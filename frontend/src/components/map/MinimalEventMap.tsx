import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Map, { AttributionControl, NavigationControl } from 'react-map-gl/mapbox';
import type { MapMouseEvent, MapRef, ViewState } from 'react-map-gl/mapbox';
import { Globe } from 'lucide-react';

import { useCountryBubbles, type CountryBubble } from '../../hooks/useCountryBubbles';
import { useIsPhone } from '../../hooks/useIsPhone';
import { useStore } from '../../store/useStore';
import { COUNTRY_MAX_ZOOM, MAP_FONT, mapPalette, showBaseCountryLabels, tuneBasemap, overviewView } from '../../lib/mapStyle';
import { BubbleTooltip, type HoveredBubble } from './BubbleTooltip';
import type { Bounds, Reserved } from '../../lib/layoutBubbles';
import { COUNTRY_BUBBLE_LAYER, CountryBubbles } from './CountryBubbles';
import { CountryKey } from './MapLegend';
import { MapUnavailable } from './MapUnavailable';
import { SelectedCountry } from './SelectedCountry';

const TOKEN = import.meta.env.VITE_MAPBOX_ACCESS_TOKEN;
const HAS_TOKEN = typeof TOKEN === 'string' && TOKEN.trim().length > 0;
const FOCUS_ZOOM = 3;
/** Overlay corners in px: the key, Mapbox's logo, and the button that joins them over a close-up. */
const LOGO: Reserved = { corner: 'bottom-left', width: 104, height: 36 };
const KEY: Reserved[] = [{ corner: 'top-left', width: 156, height: 178 }, LOGO];
const NOTHING: Reserved[] = [LOGO];
const WITH_BUTTON: Reserved[] = [...KEY, { corner: 'top-right', width: 210, height: 50 }];

type MinimalEventMapProps = {
  themeCategory: string | null;
  className?: string;
};

export const MinimalEventMap = ({ themeCategory, className = '' }: MinimalEventMapProps) => {
  const { selectedCountry, setSelectedCountry, setSelectedEvent, isDarkTheme } = useStore();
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
    const next: Bounds = [visible.getWest(), visible.getSouth(), visible.getEast(), visible.getNorth()];
    setBounds((prev) => (prev?.every((edge, i) => edge === next[i]) ? prev : next));
  };
  const palette = mapPalette(isDarkTheme);
  const isPhone = useIsPhone();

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
            // On a phone the page has to keep scrolling under the finger.
            dragPan={!isPhone}
            touchZoomRotate={!isPhone}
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
            <CountryBubbles data={bubbles} zoom={zoom} bounds={bounds} reserved={isPhone ? NOTHING : focused ? WITH_BUTTON : KEY} />
          </Map>
        )}
        <BubbleTooltip hovered={hovered} />
        {focused && (
          <button type="button" onClick={() => setWorldFor(selectedCountry)} className="control absolute top-3 right-14 z-10">
            <Globe size={13} />
            Show the world
          </button>
        )}
        {HAS_TOKEN && <CountryKey zoom={zoom} className="absolute top-3 left-3 z-10 max-lg:hidden" />}
    </section>
  );
};
