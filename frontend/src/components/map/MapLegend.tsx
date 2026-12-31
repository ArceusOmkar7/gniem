import type { ReactNode } from 'react';

import { mapPalette, rampGradient, volumeRadius } from '../../lib/mapStyle';
import { useStore } from '../../store/useStore';

type MapLegendProps = {
  /** World and country zooms return counts per area; closer zooms return events. */
  isAggregated: boolean;
  hasUnusual: boolean;
};

const SIZES = [10, 100, 1000];

const Key = ({ mark, children }: { mark: ReactNode; children: ReactNode }) => (
  <li className="flex items-center gap-2.5 text-xs text-ink-2">
    <span className="flex w-4 justify-center">{mark}</span>
    {children}
  </li>
);

export const MapLegend = ({ isAggregated, hasUnusual }: MapLegendProps) => {
  const { mapMode, isDarkTheme } = useStore();
  const palette = mapPalette(isDarkTheme);
  const isPoints = mapMode === 'clusters';

  return (
    <div className="absolute bottom-5 left-5 z-10 w-56 rounded-panel border border-line bg-panel px-4 py-3.5">
      {!isAggregated ? (
        <>
          <h2 className="text-ui font-medium text-ink">Goldstein scale</h2>
          <ul className="mt-2.5 flex flex-col gap-2 text-xs">
            {[
              { label: 'Conflict', note: 'below −2', color: palette.conflict },
              { label: 'Neutral', note: '−2 to 2', color: palette.neutral },
              { label: 'Cooperative', note: 'above 2', color: palette.coop },
            ].map((entry) => (
              <li key={entry.label} className="flex items-center gap-2.5">
                <span className="flex w-4 justify-center">
                  <span className="size-2.5 rounded-full" style={{ background: entry.color }} />
                </span>
                <span className="text-ink-2">{entry.label}</span>
                <span className="ml-auto text-ink-3 tabular-nums">{entry.note}</span>
              </li>
            ))}
          </ul>
        </>
      ) : isPoints ? (
        <>
          <h2 className="text-ui font-medium text-ink">Events per point</h2>
          <div className="mt-3 flex items-end justify-between px-1">
            {SIZES.map((size) => (
              <span key={size} className="flex flex-col items-center gap-1.5 text-xs text-ink-3 tabular-nums">
                <span
                  className="rounded-full border"
                  style={{
                    width: volumeRadius(size) * 2,
                    height: volumeRadius(size) * 2,
                    borderColor: palette.volume,
                    background: `color-mix(in srgb, ${palette.volume} 32%, transparent)`,
                  }}
                />
                {size.toLocaleString()}
              </span>
            ))}
          </div>
        </>
      ) : (
        <>
          <h2 className="text-ui font-medium text-ink">Event density</h2>
          <div className="mt-3 h-2 rounded-full" style={{ background: rampGradient(isDarkTheme) }} />
          <div className="mt-1.5 flex justify-between text-xs text-ink-3">
            <span>Low</span>
            <span>High</span>
          </div>
        </>
      )}

      {(isPoints || hasUnusual) && (
        <ul className="mt-3 flex flex-col gap-2 border-t border-line pt-3">
          {isPoints && (
            <Key mark={<span className="size-2 rounded-full" style={{ background: palette.ink }} />}>
              Event, over 10 mentions
            </Key>
          )}
          {hasUnusual && (
            <Key
              mark={
                <span
                  className="flex size-4 items-center justify-center rounded-full border"
                  style={{ borderColor: palette.caution }}
                >
                  <span className="size-2 rounded-full border-[1.5px]" style={{ borderColor: palette.caution }} />
                </span>
              }
            >
              Unusual activity
            </Key>
          )}
        </ul>
      )}
    </div>
  );
};
