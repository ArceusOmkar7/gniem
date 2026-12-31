import type { ReactNode } from 'react';

import { usePreviousPulse, usePulse } from '../../hooks/usePulse';
import { formatCompact, formatPercent, formatSigned } from '../../lib/format';
import { CountryName } from '../ui/CountryName';

const Kpi = ({
  label,
  value,
  note,
  loading,
}: {
  label: string;
  value: ReactNode;
  note?: ReactNode;
  loading: boolean;
}) => (
  <div className="min-w-0 bg-panel px-5 py-4">
    <dt className="text-ui text-ink-2">{label}</dt>
    <dd className="mt-1">
      {loading ? (
        <div className="py-1"><div className="skeleton h-6 w-28" /></div>
      ) : (
        <div className="h-8 text-base leading-8 @lg:text-[1.375rem] font-semibold tracking-[-0.015em] text-ink tabular-nums">
          {value}
        </div>
      )}
      <div className="min-h-4 text-xs text-ink-3">{note}</div>
    </dd>
  </div>
);

const Change = ({ value, span }: { value: string; span: string }) => (
  <>
    <span className="font-medium text-ink-2 tabular-nums">{value}</span> vs {span}
  </>
);

export const KpiStrip = ({ themeCategory }: { themeCategory: string | null }) => {
  const pulseQuery = usePulse(themeCategory);
  const { previous, days } = usePreviousPulse(themeCategory);
  const pulse = pulseQuery.data;
  const loading = !pulse && !pulseQuery.isError;
  const missing = '–';
  const span = days === 1 ? 'the day before' : days === 7 ? 'prior week' : `prior ${days} days`;
  const eventChange =
    pulse && previous?.total_events_today
      ? (pulse.total_events_today - previous.total_events_today) / previous.total_events_today
      : null;
  const shareChange =
    pulse && previous?.total_events_today ? (pulse.global_conflict_ratio - previous.global_conflict_ratio) * 100 : null;

  return (
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-panel border border-line bg-line @4xl:grid-cols-4">
      <Kpi
        label="Events"
        loading={loading}
        value={pulse ? pulse.total_events_today.toLocaleString() : missing}
        note={
          eventChange != null ? <Change value={`${formatSigned(eventChange * 100)}%`} span={span} /> : 'In the selected range'
        }
      />
      <Kpi
        label="Conflict share"
        loading={loading}
        value={pulse?.global_conflict_ratio != null ? formatPercent(pulse.global_conflict_ratio) : missing}
        note={
          shareChange != null ? <Change value={`${formatSigned(shareChange)} pts`} span={span} /> : 'Verbal or material conflict'
        }
      />
      <Kpi
        label="Most active"
        loading={loading}
        value={
          pulse?.most_active_country ? (
            <CountryName className="block" display={pulse.most_active_display} code={pulse.most_active_country} />
          ) : (
            missing
          )
        }
        note={pulse && `${formatCompact(pulse.most_active_count)} events`}
      />
      <Kpi
        label="Most hostile"
        loading={loading}
        value={
          pulse?.most_hostile_country ? (
            <CountryName className="block" display={pulse.most_hostile_display} code={pulse.most_hostile_country} />
          ) : (
            missing
          )
        }
        note="Lowest average tone"
      />
    </dl>
  );
};
