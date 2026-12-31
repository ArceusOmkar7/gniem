import { mapPalette, rampGradient } from '../../lib/mapStyle';
import { useStore } from '../../store/useStore';

type MapLegendProps = {
  /** World and country zooms return counts per area; closer zooms return events. */
  isAggregated: boolean;
  points: number;
  hasAnomalies: boolean;
};

export const MapLegend = ({ isAggregated, points, hasAnomalies }: MapLegendProps) => {
  const { mapMode, isDarkTheme } = useStore();
  const palette = mapPalette(isDarkTheme);
  const showsPopular = mapMode === 'clusters';

  const goldstein = [
    { label: 'Conflict', note: 'below −2', color: palette.conflict },
    { label: 'Neutral', note: '−2 to 2', color: palette.neutral },
    { label: 'Cooperative', note: 'above 2', color: palette.coop },
  ];

  return (
    <div className="absolute bottom-5 left-5 z-10 w-56 rounded-panel border border-line bg-panel px-4 py-3.5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-ui font-medium text-ink">
          {isAggregated ? 'Events by area' : 'Events by Goldstein scale'}
        </h2>
        {isAggregated && <span className="text-xs text-ink-3 tabular-nums">{points.toLocaleString()} areas</span>}
      </div>

      {isAggregated ? (
        <>
          <div className="mt-3 h-2 rounded-full" style={{ background: rampGradient(isDarkTheme) }} />
          <div className="mt-1.5 flex justify-between text-xs text-ink-3">
            <span>Fewer</span>
            <span>More</span>
          </div>
        </>
      ) : (
        <ul className="mt-3 flex flex-col gap-2 text-xs">
          {goldstein.map((entry) => (
            <li key={entry.label} className="flex items-center gap-2.5">
              <span className="size-2.5 rounded-full" style={{ background: entry.color }} />
              <span className="text-ink">{entry.label}</span>
              <span className="ml-auto text-ink-3 tabular-nums">{entry.note}</span>
            </li>
          ))}
        </ul>
      )}

      {(showsPopular || hasAnomalies) && (
        <ul className="mt-3 flex flex-col gap-2 border-t border-line pt-3 text-xs text-ink-2">
          {showsPopular && (
            <li className="flex items-center gap-2.5">
              <span className="size-2.5 rounded-full border-[1.5px]" style={{ borderColor: palette.ink }} />
              Over 10 mentions
            </li>
          )}
          {hasAnomalies && (
            <li className="flex items-center gap-2.5">
              <span className="size-2.5 rounded-full border-[1.5px]" style={{ borderColor: palette.caution }} />
              Unusual activity
            </li>
          )}
        </ul>
      )}
    </div>
  );
};
