import type { ReactNode } from 'react';

import { COUNTRY_MAX_ZOOM, countryRadius, mapPalette, rampGradient, volumeRadius } from '../../lib/mapStyle';
import { useDateWindow } from '../../hooks/useDateWindow';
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
  <li className="flex items-center gap-1.5 text-xs text-ink-2">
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
  const { isCurrent } = useDateWindow();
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
  ) : null;

  // The two world views share the overview's one-line key, which leaves the map itself clear.
  if (isAggregated && (mapMode === 'heatmap' || zoom < COUNTRY_MAX_ZOOM)) {
    return (
      <ul className="absolute bottom-4 left-4 z-10 flex min-h-8 items-center gap-x-4 rounded-control border border-line bg-panel px-3 text-xs text-ink-2 max-sm:flex-col max-sm:items-start max-sm:gap-y-1.5 max-sm:py-2.5">
        {mapMode === 'heatmap' ? (
          <>
            <li className="text-ink">Local event density</li>
            <li className="flex items-center gap-2 text-ink-3">
              Low
              <span className="h-2 w-28 rounded-full" style={{ background: rampGradient(isDarkTheme) }} />
              High
            </li>
          </>
        ) : (
          <>
            <Key mark={<span className="rounded-full ring-2 ring-ink"><Swatch color={palette.conflict} diameter={10} /></span>}>Critical <span className="text-ink-3 tabular-nums">71+</span></Key>
            <Key mark={<span className="rounded-full ring-1 ring-ink"><Swatch color={palette.elevated} diameter={10} /></span>}>Elevated <span className="text-ink-3 tabular-nums">51+</span></Key>
            <Key mark={<Swatch color={palette.quiet} diameter={10} />}>Lower</Key>
            {isCurrent && <Key mark={<UnusualMark />}>Unusual</Key>}
            <li className="flex items-center gap-2 border-l border-line-strong pl-4 text-ink-3 tabular-nums max-sm:hidden">
              {[100, 1000].map((size) => (
                <span key={size} className="flex items-center gap-1.5">
                  <Swatch color={palette.quiet} diameter={countryRadius(size, zoom) * 2} />
                  {size.toLocaleString()}
                </span>
              ))}
              events
            </li>
          </>
        )}
      </ul>
    );
  }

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
