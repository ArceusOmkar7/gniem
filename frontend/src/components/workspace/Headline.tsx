/** What changed, in words, beside the three numbers that frame it. */
import type { ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';

import { useDailyTrend } from '../../hooks/useDailyTrend';
import { useUnusualFilter } from '../../hooks/useUnusualFilter';
import { usePreviousPulse, usePulse } from '../../hooks/usePulse';
import { useDeltas, useThreats } from '../../hooks/useThreats';
import { useUnusualActivity } from '../../hooks/useUnusualActivity';
import { useCountries } from '../../hooks/useCountries';
import { cleanGkgTheme } from '../../lib/gdelt-lookups';
import { apiService } from '../../services/api';
import { useStore } from '../../store/useStore';
import { useDateWindow } from '../../hooks/useDateWindow';
import { formatPercent, formatRange, formatSigned } from '../../lib/format';
import { toneLabel } from '../../lib/severity';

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

const Num = ({ children }: { children: ReactNode }) => <span className="font-medium text-ink">{children}</span>;

export const Headline = ({ themeCategory, filterLabel }: { themeCategory: string | null; filterLabel?: string }) => {
  const { setSelectedEvent, setSelectedCountry, scope, dateRange, geoFilter } = useStore();
  const { nameOf } = useCountries();
  const { data: pulse, isError } = usePulse(themeCategory, true);
  const { previous, days } = usePreviousPulse(themeCategory);
  const { threats, byCode } = useThreats();
  const { isCurrent } = useDateWindow();
  const flagged = useUnusualFilter();
  const { data: trend } = useDailyTrend(themeCategory);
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

  const subject = scope ? byCode.get(scope) : threats?.[0];
  const change = isCurrent && subject ? deltas?.[subject.country_code]?.score_delta : undefined;
  const moved = change ? `, ${change > 0 ? 'up' : 'down'} ${Math.abs(change)} in a week` : '';
  const spike = isCurrent ? unusual.find((entry) => entry.spike && (!scope || entry.code === scope)) : undefined;
  const spikeText = spike?.spike && (
    <>
      <Num>{spike.spike.ratio.toFixed(1)}×</Num> its usual events today
    </>
  );
  // The open country's panel has the scores, so the headline says what the coverage is about.
  const stats = useQuery({
    queryKey: ['regional-stats', scope, dateRange],
    queryFn: () => apiService.getRegionalStats(scope!, dateRange[0], dateRange[1], geoFilter),
    enabled: !!scope,
  });
  const topics = [...new Set((stats.data?.top_themes ?? []).map((theme: { name: string }) => cleanGkgTheme(theme.name).toLowerCase()))].slice(0, 3);
  const span = days === 1 ? 'vs prior day' : days === 7 ? 'vs prior week' : `vs prior ${days} days`;
  const flaggedTotals = (trend?.data ?? []).reduce(
    (sum, day) => ({ total: sum.total + day.total, conflict: sum.conflict + day.conflict }),
    { total: 0, conflict: 0 }
  );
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
      <p className="min-w-0 flex-1 xl:line-clamp-2 xl:min-h-[3.375rem] xl:content-center font-serif text-[1.1875rem] leading-[1.6875rem] text-pretty text-ink-2">
        {scope ? (
          <>
            <b className="font-semibold text-ink">{subject?.country_display ?? nameOf(scope)}</b>{' '}
            {topics.length > 1 ? (
              <>
                {isCurrent ? 'is' : 'was'} covered mostly for {topics.slice(0, -1).join(', ')} and {topics[topics.length - 1]}
                {spikeText && <>, with {spikeText}</>}.
              </>
            ) : spikeText ? (
              <>is seeing {spikeText}.</>
            ) : (
              <>{isCurrent ? 'is' : 'was'} in {(pulse?.total_events_today ?? 0).toLocaleString()} events.</>
            )}
          </>
        ) : flagged ? (
          <>
            <Num>{flagged.length}</Num> {flagged.length === 1 ? 'country is' : 'countries are'} unusual today.{' '}
            {spike && (
              <>
                {country(spike.code, spike.display)} stands out most, with {spikeText}.
              </>
            )}
          </>
        ) : subject && filterLabel && pulse?.most_active_country ? (
          <>
            {country(pulse.most_active_country, pulse.most_active_display)} {isCurrent ? 'leads' : 'led'} with{' '}
            <Num>{pulse.most_active_count.toLocaleString()}</Num> {filterLabel} events.{' '}
            {country(subject.country_code, subject.country_display)} {isCurrent ? 'has' : 'had'} the highest threat score,{' '}
            <Num>{subject.score}</Num>.
          </>
        ) : subject ? (
          <>
            {country(subject.country_code, subject.country_display)}{' '}
            {isCurrent ? 'has' : 'had'} the highest threat score, <Num>{subject.score}</Num>
            {moved}
            {isCurrent ? '' : `, for ${formatRange(dateRange[0], dateRange[1]).replace(/ /g, '\u00a0')}`}.{' '}
            {spike && (
              <>
                {country(spike.code, spike.display)} has {spikeText}.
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
      {flagged ? (
        <dl className="flex shrink-0 gap-5 max-sm:gap-4">
          <Figure className="sm:w-34" label="Their events" value={flaggedTotals.total.toLocaleString()} note="in this range" />
          <Figure
            className="sm:w-22"
            label="Conflict share"
            value={flaggedTotals.total ? formatPercent(flaggedTotals.conflict / flaggedTotals.total, 0) : '–'}
            note="of their events"
          />
          <Figure
            className="sm:w-24"
            label="Of the world"
            value={pulse ? formatPercent(flaggedTotals.total / Math.max(1, pulse.total_events_today), 0) : '–'}
            note="of all events"
          />
        </dl>
      ) : (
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
      )}
    </section>
  );
};
