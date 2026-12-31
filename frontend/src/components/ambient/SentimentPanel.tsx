import { useQuery } from '@tanstack/react-query';

import { useStore } from '../../store/useStore';
import { apiService } from '../../services/api';
import { formatSigned } from '../../lib/format';
import { toneLabel } from '../../lib/severity';
import { Panel, PanelMessage, SkeletonRows } from '../ui/Panel';

const PARTS = [
  { key: 'hostile', label: 'Hostile', note: 'Conflict events', bar: 'bg-conflict' },
  { key: 'neutral', label: 'Neutral', note: 'Talks, flat tone', bar: 'bg-neutral' },
  { key: 'positive', label: 'Positive', note: 'Cooperation', bar: 'bg-coop' },
] as const;

/** GDELT tone runs -100..100, but global averages stay well inside ±10. */
const TONE_LIMIT = 10;

export const SentimentPanel = ({
  themeCategory,
  className,
}: {
  themeCategory: string | null;
  className?: string;
}) => {
  const { dateRange, eventRootCodes, geoFilter, dateWindowReady } = useStore();

  const { data, isError } = useQuery({
    queryKey: ['global-pulse', dateRange[0], dateRange[1], eventRootCodes, geoFilter, themeCategory],
    queryFn: () => apiService.getGlobalPulse(dateRange[0], dateRange[1], eventRootCodes, geoFilter, themeCategory),
    enabled: dateWindowReady,
    staleTime: 60_000,
  });

  const sentiment = data?.sentiment;
  const tone = data?.avg_global_tone;
  const hasData = !!sentiment && PARTS.some((part) => sentiment[part.key] > 0);

  return (
    <Panel title="Sentiment" note="share of events" className={className}>
      {isError ? (
        <PanelMessage title="Sentiment didn’t load" detail="It will retry on the next refresh." />
      ) : !data ? (
        <SkeletonRows rows={4} />
      ) : !hasData ? (
        <PanelMessage title="No events match these filters" detail="Widen the date range or clear a filter." />
      ) : (
        <div className="flex flex-1 flex-col justify-between gap-5 px-5 pt-2 pb-5">
          <div className="flex h-2.5 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
            {PARTS.map((part) => (
              <div key={part.key} className={part.bar} style={{ width: `${sentiment[part.key]}%` }} />
            ))}
          </div>

          <dl className="flex flex-col gap-3">
            {PARTS.map((part) => (
              <div key={part.key} className="flex items-baseline gap-3">
                <span className={`size-2 shrink-0 rounded-full ${part.bar}`} />
                <dt className="flex-1 text-ui text-ink">
                  {part.label} <span className="ml-1 text-xs text-ink-3">{part.note}</span>
                </dt>
                <dd className="text-sm font-medium text-ink tabular-nums">{sentiment[part.key].toFixed(1)}%</dd>
              </div>
            ))}
          </dl>

          {tone != null && (
            <div className="border-t border-line pt-4">
              <div className="flex items-baseline justify-between text-ui">
                <span className="text-ink-2">Average tone</span>
                <span className="font-medium text-ink tabular-nums">
                  {formatSigned(tone, 2)} <span className="ml-1 font-normal text-ink-3">{toneLabel(tone)}</span>
                </span>
              </div>
              <ToneScale value={tone} limit={TONE_LIMIT} className="mt-3" />
            </div>
          )}
        </div>
      )}
    </Panel>
  );
};

/** A signed scale with zero in the centre. Also used for Goldstein values. */
export const ToneScale = ({
  value,
  limit,
  className = '',
}: {
  value: number;
  limit: number;
  className?: string;
}) => {
  const position = Math.max(0, Math.min(100, ((value + limit) / (2 * limit)) * 100));
  return (
    <div className={className}>
      <div className="relative h-1 rounded-full bg-raised">
        <span className="absolute top-1/2 left-1/2 h-2 w-px -translate-y-1/2 bg-line-strong" />
        <span
          className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-panel bg-ink"
          style={{ left: `${position}%` }}
        />
      </div>
      <div className="mt-2 flex justify-between text-xs text-ink-3 tabular-nums">
        <span>−{limit}</span>
        <span>0</span>
        <span>+{limit}</span>
      </div>
    </div>
  );
};
