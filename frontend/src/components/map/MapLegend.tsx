import type { ReactNode } from 'react';

import { COUNTRY_MAX_ZOOM, countryRadius, mapPalette, rampGradient, volumeRadius } from '../../lib/mapStyle';
import { useDateWindow } from '../../hooks/useDateWindow';
import { useStore } from '../../store/useStore';
import { UnusualMark } from '../ui/UnusualTag';

const Swatch = ({ color, diameter }: { color: string; diameter: number }) => (
  <span className="block shrink-0 rounded-full" style={{ width: diameter, height: diameter, background: color }} />
);

/** Countries below 51: muted, so they never compete with the ones above. */
const QuietSwatch = () => <span className="block size-2.5 rounded-full border-[1.5px] border-quiet-edge bg-quiet" />;
/** Hollow, so the scale can't be mistaken for a marker. */
const SizeSwatch = ({ diameter }: { diameter: number }) => (
  <span className="block shrink-0 rounded-full border border-ink-3" style={{ width: diameter, height: diameter }} />
);

const SIZES = [2500, 500];

/** One key for country bubbles, on both maps. Narrow enough to sit over open ocean. */
export const CountryKey = ({ zoom, className = '' }: { zoom: number; className?: string }) => {
  const { isDarkTheme } = useStore();
  const { isCurrent } = useDateWindow();
  const palette = mapPalette(isDarkTheme);
  const range = (text: string) => <span className="ml-auto pl-2 text-ink-3 tabular-nums">{text}</span>;
  return (
    <ul className={`flex min-w-34 flex-col gap-1.5 rounded-control border border-line bg-panel px-2.5 py-2 ${className}`}>
      <Key mark={<span className="rounded-full ring-2 ring-ink"><Swatch color={palette.conflict} diameter={9} /></span>}>Critical {range('71+')}</Key>
      <Key mark={<span className="rounded-full ring-1 ring-ink"><Swatch color={palette.elevated} diameter={9} /></span>}>Elevated {range('51+')}</Key>
      <Key mark={<QuietSwatch />}>Lower</Key>
      {isCurrent && <Key mark={<UnusualMark />}>Unusual</Key>}
      <li className="mt-0.5 flex items-center gap-2.5 border-t border-line pt-2 text-xs whitespace-nowrap text-ink-3 tabular-nums">
        {/* Nested, like the scale on a printed map. */}
        <span className="relative shrink-0" style={{ width: countryRadius(SIZES[0], zoom) * 2, height: countryRadius(SIZES[0], zoom) * 2 }}>
          {SIZES.map((size) => (
            <span key={size} className="absolute bottom-0 left-1/2 -translate-x-1/2">
              <SizeSwatch diameter={countryRadius(size, zoom) * 2} />
            </span>
          ))}
        </span>
        <span>
          {SIZES.map((size) => size.toLocaleString()).reverse().join(' and ')}
          <br />
          events
        </span>
      </li>
    </ul>
  );
};

/** The same key as one line, for under the small map on a phone. */
export const CountryKeyLine = ({ className = '' }: { className?: string }) => {
  const palette = mapPalette(useStore().isDarkTheme);
  const { isCurrent } = useDateWindow();
  return (
    <ul className={`flex items-center justify-between px-4 ${className}`}>
      <Key mark={<span className="rounded-full ring-2 ring-ink"><Swatch color={palette.conflict} diameter={9} /></span>}>Critical</Key>
      <Key mark={<span className="rounded-full ring-1 ring-ink"><Swatch color={palette.elevated} diameter={9} /></span>}>Elevated</Key>
      <Key mark={<QuietSwatch />}>Lower</Key>
      {isCurrent && <Key mark={<UnusualMark />}>Unusual</Key>}
    </ul>
  );
};

const Sizes = ({ sizes, radius, color }: { sizes: number[]; radius: (n: number) => number; color: string }) => (
  <div className="mt-3 flex items-end justify-between px-1 max-sm:hidden">
    {sizes.map((size) => (
      <span key={size} className="flex flex-col items-center gap-1.5 text-xs text-ink-3 tabular-nums">
        <Swatch color={color} diameter={radius(size) * 2} />
        {size.toLocaleString()}
      </span>
    ))}
  </div>
);

const Key = ({ mark, children }: { mark: ReactNode; children: ReactNode }) => (
  <li className="flex items-center gap-1.5 text-xs text-ink-2">
    <span className="flex w-4 shrink-0 justify-center">{mark}</span>
    {children}
  </li>
);

const Keys = ({ children }: { children: ReactNode }) => (
  <ul className="mt-3 flex flex-col gap-2 border-t border-line pt-3 max-sm:mt-2 max-sm:gap-1.5 max-sm:pt-2">{children}</ul>
);

/** Always describes what is on screen: countries, areas, single events or density. */
export const MapLegend = ({ zoom, isAggregated }: { zoom: number; isAggregated: boolean }) => {
  const { mapMode, isDarkTheme } = useStore();
  const palette = mapPalette(isDarkTheme);

  const content = !isAggregated ? (
    <>
      <h2 className="text-ui font-medium text-ink">Goldstein score</h2>
      <ul className="mt-2.5 flex flex-col gap-2 text-xs">
        {[
          { label: 'Conflict', note: 'below −2', color: palette.clash },
          { label: 'Neutral', note: '−2 to 2', color: palette.neutral },
          { label: 'Cooperative', note: 'above 2', color: palette.coop },
        ].map((entry) => (
          <li key={entry.label} className="flex items-center gap-2.5">
            <span className="size-2.5 rounded-full" style={{ background: entry.color }} />
            <span className="text-ink-2">{entry.label}</span>
            <span className="ml-auto text-ink-3 tabular-nums">{entry.note}</span>
          </li>
        ))}
      </ul>
    </>
  ) : null;

  if (isAggregated && mapMode === 'heatmap') {
    return (
      <p className="absolute bottom-4 left-4 z-10 flex min-h-8 items-center gap-x-4 rounded-control border border-line bg-panel px-3 text-xs text-ink max-sm:flex-col max-sm:items-start max-sm:gap-y-1.5 max-sm:py-2.5">
        Events per area
        <span className="flex items-center gap-2 text-ink-3">
          Low
          <span className="h-2 w-28 rounded-full" style={{ background: rampGradient(isDarkTheme) }} />
          High
        </span>
      </p>
    );
  }
  if (isAggregated && zoom < COUNTRY_MAX_ZOOM) return <CountryKey zoom={zoom} className="absolute bottom-4 left-4 z-10" />;

  const detail = content ?? (
    <>
      <h2 className="text-ui font-medium text-ink">Events per area</h2>
      <Sizes sizes={[10, 100, 1000]} radius={volumeRadius} color={palette.volume} />
      <Keys>
        <Key mark={<span className="size-2 rounded-full" style={{ background: palette.ink }} />}>
          Event, over 10 mentions
        </Key>
      </Keys>
    </>
  );

  return (
    <div className="absolute bottom-4 left-4 z-10 w-56 rounded-panel border border-line bg-panel px-4 py-3.5 max-sm:w-auto max-sm:px-3 max-sm:py-2.5">{detail}</div>
  );
};
