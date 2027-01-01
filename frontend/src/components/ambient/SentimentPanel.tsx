import { usePulse } from '../../hooks/usePulse';
import { formatSigned } from '../../lib/format';
import { toneLabel } from '../../lib/severity';
import { KindMark } from '../ui/KindMark';
import { InfoTip } from '../ui/InfoTip';
import { GLOSSARY } from '../../lib/glossary';
import { Panel, PanelMessage, SkeletonRows } from '../ui/Panel';

const PARTS = [
  { key: 'hostile', label: 'Conflict', note: 'Verbal or material', bar: 'bg-conflict-fill', kind: 'conflict' },
  { key: 'neutral', label: 'Neutral', note: 'Statements and talks', bar: 'bg-neutral', kind: 'neutral' },
  { key: 'positive', label: 'Cooperative', note: 'Aid, agreements', bar: 'bg-coop', kind: 'cooperative' },
] as const;

/** Rounds so that the parts still add up to 100. */
const wholePercentages = (values: number[]) => {
  const floors = values.map(Math.floor);
  const spare = Math.round(values.reduce((a, b) => a + b, 0)) - floors.reduce((a, b) => a + b, 0);
  const byRemainder = values.map((value, i) => [value - floors[i], i]).sort((a, b) => b[0] - a[0]);
  for (const [, i] of byRemainder.slice(0, spare)) floors[i] += 1;
  return floors;
};

/** GDELT tone runs -100..100, but global averages stay well inside ±10. */
const TONE_LIMIT = 10;

export const SentimentPanel = ({
  themeCategory,
  className,
}: {
  themeCategory: string | null;
  className?: string;
}) => {
  const { data, isError } = usePulse(themeCategory, true);

  const sentiment = data?.sentiment;
  const tone = data?.avg_global_tone;
  const shown = PARTS.filter((part) => (sentiment?.[part.key] ?? 0) > 0);
  const whole = wholePercentages(shown.map((part) => sentiment?.[part.key] ?? 0));
  const hasData = !!sentiment && shown.length > 0;

  return (
    <Panel title="Event mix" note="share of events" className={className}>
      {isError ? (
        <PanelMessage title="The event mix didn’t load" detail="It will retry on the next refresh." />
      ) : !data ? (
        <SkeletonRows rows={4} />
      ) : !hasData ? (
        <PanelMessage title="No events match these filters" detail="Widen the date range or clear a filter." />
      ) : (
        <div className="flex flex-1 flex-col px-4 sm:px-5 pt-2 pb-5">
          <div className="flex h-2.5 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
            {shown.map((part) => (
              <div key={part.key} className={part.bar} style={{ width: `${sentiment[part.key]}%` }} />
            ))}
          </div>

          <dl className="mt-2 flex flex-col divide-y divide-line">
            {shown.map((part, index) => (
              <div key={part.key} className="flex h-11 items-center gap-3">
                <KindMark kind={part.kind} />
                <dt className="flex-1 text-ui text-ink">
                  {part.label} <span className="ml-1 text-xs text-ink-3">{part.note}</span>
                </dt>
                <dd className="text-sm font-medium text-ink tabular-nums">{whole[index]}%</dd>
              </div>
            ))}
          </dl>
          {shown.length === 1 && (
            <p className="mt-1 text-xs leading-relaxed text-ink-3">The current filter only includes events of this kind.</p>
          )}

          {tone != null && (
            <div className="mt-auto border-t border-line pt-3.5">
              <div className="flex items-baseline justify-between text-ui">
                <span className="flex items-center gap-0.5 text-ink-2">
                  Average tone
                  <InfoTip label="tone">{GLOSSARY.tone}</InfoTip>
                </span>
                <span className="font-medium text-ink tabular-nums">
                  {formatSigned(tone)} <span className="ml-1 font-normal text-ink-3">{toneLabel(tone)}</span>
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
          style={{ left: `calc(6px + ${position / 100} * (100% - 12px))` }}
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
