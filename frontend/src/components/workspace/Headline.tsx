/** What changed, in words, beside the three numbers that frame it. */
import type { ReactNode } from 'react';

import { usePreviousPulse, usePulse } from '../../hooks/usePulse';
import { useDeltas, useThreats } from '../../hooks/useThreats';
import { useUnusualActivity } from '../../hooks/useUnusualActivity';
import { useStore } from '../../store/useStore';
import { useDateWindow } from '../../hooks/useDateWindow';
import { formatPercent, formatRange, formatSigned } from '../../lib/format';
import { threatSeverity, toneLabel } from '../../lib/severity';

const Figure = ({
  label,
  value,
  note,
  className,
}: {
  label: string;
  value: ReactNode;
  note: ReactNode;
  /** Fixed widths, so the numbers hold still while filters change. */
  className: string;
}) => (
  <div className={`flex min-w-0 flex-col max-sm:flex-1 ${className}`}>
    <dt className="text-xs text-ink-3">{label}</dt>
    <dd className="text-lg leading-6 font-semibold tracking-[-0.01em] whitespace-nowrap text-ink tabular-nums">{value}</dd>
    <dd className="text-xs whitespace-nowrap text-ink-2 tabular-nums">{note}</dd>
  </div>
);

export const Headline = ({ themeCategory, filterLabel }: { themeCategory: string | null; filterLabel?: string }) => {
  const { setSelectedEvent, setSelectedCountry, scope, dateRange } = useStore();
  const { data: pulse, isError } = usePulse(themeCategory, true);
  const { previous, days } = usePreviousPulse(themeCategory);
  const { threats, byCode } = useThreats();
  const { available, end, last } = useDateWindow();
  const deltas = useDeltas();
  const { countries: unusual } = useUnusualActivity();

  const open = (code: string) => {
    setSelectedEvent(null); // must precede setSelectedCountry
    setSelectedCountry(code);
  };
  const country = (code: string, display?: string | null) => (
    <button
      type="button"
      onClick={() => open(code)}
      className="font-semibold text-ink underline decoration-accent/60 decoration-[1.5px] underline-offset-4 transition-colors duration-150 hover:decoration-accent"
    >
      {display ?? code}
    </button>
  );

  // Week-over-week changes and unusual activity only exist for the latest day.
  const isCurrent = !available || end === last;
  const subject = scope ? byCode.get(scope) : threats?.[0];
  const change = isCurrent && subject ? deltas?.[subject.country_code]?.score_delta : undefined;
  const moved = change ? `, ${change > 0 ? 'up' : 'down'} ${Math.abs(change)} in a week` : '';
  const spike = isCurrent ? unusual.find((entry) => entry.spike && (!scope || entry.code === scope)) : undefined;
  const spikeText = spike?.spike && `is seeing ${spike.spike.ratio.toFixed(1)}× its usual events.`;
  const span = days === 1 ? 'vs prior day' : days === 7 ? 'vs prior week' : `vs prior ${days} days`;
  const eventChange =
    pulse && previous?.total_events_today
      ? (pulse.total_events_today - previous.total_events_today) / previous.total_events_today
      : null;
  const shareChange =
    pulse && previous?.total_events_today ? (pulse.global_conflict_ratio - previous.global_conflict_ratio) * 100 : null;

  return (
    <section
      aria-label="Summary"
      className="flex shrink-0 gap-x-10 gap-y-3 bg-lead px-4 py-3.5 max-xl:flex-col sm:px-5 xl:items-center"
    >
      <p className="min-w-0 flex-1 font-serif text-[1.1875rem] leading-[1.6875rem] text-pretty text-ink-2">
        {subject && scope ? (
          <>
            <b className="font-semibold text-ink">{subject.country_display ?? scope}</b>{' '}
            {isCurrent ? 'has' : 'had'} a {threatSeverity(subject.score).label.toLowerCase()} threat score of {subject.score}
            {moved}. {spikeText ? `It ${spikeText}` : `${formatPercent(subject.conflict_ratio, 0)} of its events are conflict.`}
          </>
        ) : subject && filterLabel && pulse?.most_active_country ? (
          <>
            {country(pulse.most_active_country, pulse.most_active_display)} {isCurrent ? 'has' : 'had'} the most {filterLabel}{' '}
            events, {pulse.most_active_count.toLocaleString()}.{' '}
            {country(subject.country_code, subject.country_display)} {isCurrent ? 'has' : 'had'} the highest threat score,{' '}
            {subject.score}
            {moved}.
          </>
        ) : subject ? (
          <>
            {country(subject.country_code, subject.country_display)}{' '}
            {isCurrent ? 'has' : 'had'} the highest threat score, {subject.score}
            {moved}
            {isCurrent ? '' : `, for ${formatRange(dateRange[0], dateRange[1]).replace(/ /g, '\u00a0')}`}.{' '}
            {spike && (
              <>
                {country(spike.code, spike.display)} {spikeText}
              </>
            )}
          </>
        ) : threats ? (
          'No country has enough events to score with these filters.'
        ) : isError ? (
          'The summary didn’t load. It will retry within a minute.'
        ) : (
          <span className="skeleton block h-6 w-3/4" />
        )}
      </p>
      <dl className="flex shrink-0 gap-5 max-sm:gap-4">
        <Figure
          className="sm:w-34"
          label="Events"
          value={pulse ? pulse.total_events_today.toLocaleString() : '–'}
          note={
            eventChange != null ? (
              <>
                {formatSigned(eventChange * 100)}% <span className="max-sm:hidden">{span}</span>
              </>
            ) : (
              'in this range'
            )
          }
        />
        <Figure
          className="sm:w-22"
          label="Conflict share"
          value={pulse?.global_conflict_ratio != null ? formatPercent(pulse.global_conflict_ratio, 0) : '–'}
          note={pulse?.global_conflict_ratio === 1 ? 'set by the filter' : shareChange != null ? `${formatSigned(shareChange)} points` : 'of all events'}
        />
        <Figure
          className="sm:w-24"
          label="Average tone"
          value={pulse?.avg_global_tone != null ? formatSigned(pulse.avg_global_tone) : '–'}
          note={pulse?.avg_global_tone != null ? toneLabel(pulse.avg_global_tone) : 'of the coverage'}
        />
      </dl>
    </section>
  );
};
