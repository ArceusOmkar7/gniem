import type { ReactNode } from 'react';

import { COUNTRY_MAX_ZOOM, countryRadius, mapPalette, rampGradient, volumeRadius } from '../../lib/mapStyle';
import { useStore } from '../../store/useStore';
import { UnusualMark } from '../ui/UnusualTag';

const Swatch = ({ color, diameter }: { color: string; diameter: number }) => (
  <span className="block shrink-0 rounded-full" style={{ width: diameter, height: diameter, background: color }} />
);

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
  <li className="flex items-center gap-2.5 text-xs text-ink-2">
    <span className="flex w-4 justify-center">{mark}</span>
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
          { label: 'Conflict', note: 'below −2', color: palette.conflict },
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
  ) : mapMode === 'heatmap' ? (
    <>
      <h2 className="text-ui font-medium text-ink">Local event density</h2>
      <div className="mt-3 h-2 rounded-full" style={{ background: rampGradient(isDarkTheme) }} />
      <div className="mt-1.5 flex justify-between text-xs text-ink-3">
        <span>Low</span>
        <span>High</span>
      </div>
    </>
  ) : zoom < COUNTRY_MAX_ZOOM ? (
    <>
      <h2 className="text-ui font-medium text-ink">Events per country</h2>
      <Sizes sizes={[100, 1000, 2500]} radius={(size) => countryRadius(size, zoom)} color={palette.quiet} />
      <Keys>
        <Key mark={<span className="rounded-full ring-2 ring-ink"><Swatch color={palette.conflict} diameter={10} /></span>}>Critical threat</Key>
        <Key mark={<span className="rounded-full ring-1 ring-ink"><Swatch color={palette.elevated} diameter={10} /></span>}>Elevated threat</Key>
        <Key mark={<Swatch color={palette.quiet} diameter={11} />}>Lower threat</Key>
        <Key mark={<UnusualMark className="size-4" />}>Unusual</Key>
      </Keys>
    </>
  ) : (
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
    <div className="absolute bottom-4 left-4 z-10 w-56 rounded-panel border border-line bg-panel px-4 py-3.5 max-sm:w-auto max-sm:px-3 max-sm:py-2.5">{content}</div>
  );
};
