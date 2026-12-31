/** What changed, in words, beside the three numbers that frame it. */
import type { ReactNode } from 'react';

import { usePreviousPulse, usePulse } from '../../hooks/usePulse';
import { useDeltas, useThreats } from '../../hooks/useThreats';
import { useUnusualActivity } from '../../hooks/useUnusualActivity';
import { useStore } from '../../store/useStore';
import { formatPercent, formatSigned } from '../../lib/format';
import { toneLabel } from '../../lib/severity';

const Figure = ({ label, value, note }: { label: string; value: ReactNode; note: ReactNode }) => (
  <div className="flex min-w-0 flex-col max-sm:flex-1">
    <dt className="text-xs text-ink-3">{label}</dt>
    <dd className="text-lg leading-6 font-semibold tracking-[-0.01em] whitespace-nowrap text-ink tabular-nums">{value}</dd>
    <dd className="text-xs whitespace-nowrap text-ink-2 tabular-nums">{note}</dd>
  </div>
);

export const Headline = ({ themeCategory }: { themeCategory: string | null }) => {
  const { setSelectedEvent, setSelectedCountry } = useStore();
  const { data: pulse, isError } = usePulse(themeCategory);
  const { previous, days } = usePreviousPulse(themeCategory);
  const { threats } = useThreats();
  const deltas = useDeltas();
  const { countries: unusual } = useUnusualActivity();

  const open = (code: string) => {
    setSelectedEvent(null); // must precede setSelectedCountry
    setSelectedCountry(code);
  };
  const country = (code: string, display?: string) => (
    <button
      type="button"
      onClick={() => open(code)}
      className="font-semibold text-ink underline decoration-accent/60 decoration-[1.5px] underline-offset-4 transition-colors duration-150 hover:decoration-accent"
    >
      {display ?? code}
    </button>
  );

  const top = threats?.[0];
  const change = top && deltas?.[top.country_code]?.score_delta;
  const spike = unusual.find((entry) => entry.spike);
  const span = days === 1 ? 'on the day before' : days === 7 ? 'on last week' : `vs prior ${days} days`;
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
        {top ? (
          <>
            {country(top.country_code, top.country_display)} has the highest threat score, {top.score}
            {change ? `, ${change > 0 ? 'up' : 'down'} ${Math.abs(change)} in a week` : ''}.{' '}
            {spike?.spike && (
              <>
                {country(spike.code, spike.display)} is seeing {spike.spike.ratio.toFixed(1)}× its usual events.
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
      <dl className="flex shrink-0 gap-8 max-sm:gap-4">
        <Figure
          label="Events"
          value={pulse ? pulse.total_events_today.toLocaleString() : '–'}
          note={eventChange != null ? `${formatSigned(eventChange * 100)}% ${span}` : 'in this range'}
        />
        <Figure
          label="Conflict share"
          value={pulse?.global_conflict_ratio != null ? formatPercent(pulse.global_conflict_ratio) : '–'}
          note={pulse?.global_conflict_ratio === 1 ? 'set by the filter' : shareChange != null ? `${formatSigned(shareChange)} points` : 'of all events'}
        />
        <Figure
          label="Average tone"
          value={pulse?.avg_global_tone != null ? formatSigned(pulse.avg_global_tone) : '–'}
          note={pulse?.avg_global_tone != null ? toneLabel(pulse.avg_global_tone) : 'of the coverage'}
        />
      </dl>
    </section>
  );
};
