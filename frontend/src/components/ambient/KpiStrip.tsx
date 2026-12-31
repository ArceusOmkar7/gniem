import type { ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Flame, MapPin, Radio, Swords } from 'lucide-react';

import { useCountryTrend, useDailyTrend } from '../../hooks/useDailyTrend';
import { usePreviousPulse, usePulse } from '../../hooks/usePulse';
import { apiService } from '../../services/api';
import { useStore } from '../../store/useStore';
import { formatPercent, formatSigned } from '../../lib/format';
import { CountryName } from '../ui/CountryName';
import { Sparkline } from '../ui/Sparkline';

const Kpi = ({
  label,
  value,
  note,
  loading,
  trend,
  trendLabel,
  icon,
}: {
  label: string;
  value: ReactNode;
  note?: ReactNode;
  loading: boolean;
  trend?: ReactNode;
  trendLabel?: string;
  icon: ReactNode;
}) => (
  <div className="flex min-w-0 items-end justify-between gap-3 bg-panel px-5 py-3.5">
   <div className="min-w-0">
    <dt className="flex items-center gap-1.5 text-ui font-medium text-ink-2">
      {icon}
      {label}
    </dt>
    <dd className="mt-1">
      {loading ? (
        <div className="py-1"><div className="skeleton h-6 w-28" /></div>
      ) : (
        <div className="h-8 text-base leading-8 @lg:text-[1.375rem] font-semibold tracking-[-0.015em] text-ink tabular-nums">
          {value}
        </div>
      )}
      <div className="min-h-4 text-xs text-ink-2">{note}</div>
    </dd>
   </div>
   {trend && (
      <div className="flex flex-col items-end gap-0.5 pb-0.5 text-[0.6875rem] leading-4 text-ink-3 @max-5xl:hidden">
        {trend}
        {trendLabel}
      </div>
    )}
  </div>
);

const Change = ({ value, span }: { value: string; span: string }) => (
  <>
    <span className="font-semibold text-ink tabular-nums">{value}</span> vs {span}
  </>
);

const share = (day: { total: number; conflict: number }) => (day.total ? day.conflict / day.total : 0);

export const KpiStrip = ({ themeCategory }: { themeCategory: string | null }) => {
  const pulseQuery = usePulse(themeCategory);
  const { previous, previousTrend, days } = usePreviousPulse(themeCategory);
  const pulse = pulseQuery.data;
  const loading = !pulse && !pulseQuery.isError;
  const { data: trend } = useDailyTrend(themeCategory);
  const points = trend?.data ?? [];

  const { dateRange } = useStore();
  const hostile = pulse?.most_hostile_country;
  const hostileQuery = useQuery({
    queryKey: ['regional-risk-score', hostile, dateRange],
    queryFn: () => apiService.getRiskScore(hostile!, dateRange[0], dateRange[1]),
    enabled: !!hostile,
    staleTime: 120_000,
  });
  const hostileTone = hostileQuery.data?.avg_tone;
  const active = pulse?.most_active_country;
  const activeTrend = useCountryTrend(active);
  const hostileTrend = useCountryTrend(hostile);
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
        icon={<Radio size={14} className="text-accent" />}
        loading={loading}
        trend={<Sparkline before={previousTrend.map((d) => d.total)} values={points.map((d) => d.total)} color="var(--color-accent)" />}
        value={pulse ? pulse.total_events_today.toLocaleString() : missing}
        note={
          eventChange != null ? <Change value={`${formatSigned(eventChange * 100)}%`} span={span} /> : 'In the selected range'
        }
      />
      <Kpi
        label="Conflict share"
        icon={<Swords size={14} className="text-conflict" />}
        loading={loading}
        trend={<Sparkline before={previousTrend.map(share)} values={points.map(share)} color="var(--color-conflict)" />}
        value={pulse?.global_conflict_ratio != null ? formatPercent(pulse.global_conflict_ratio) : missing}
        note={
          shareChange != null ? <Change value={`${formatSigned(shareChange)} pts`} span={span} /> : 'Verbal or material conflict'
        }
      />
      <Kpi
        label="Most active"
        trend={<Sparkline before={[]} values={activeTrend.map((d) => d.total)} color="var(--color-ink-3)" />}
        trendLabel={activeTrend.length > 2 ? 'events per day' : undefined}
        icon={<MapPin size={14} className="text-ink-3" />}
        loading={loading}
        value={
          pulse?.most_active_country ? (
            <CountryName display={pulse.most_active_display} code={pulse.most_active_country} />
          ) : (
            missing
          )
        }
        note={pulse && `${pulse.most_active_count.toLocaleString()} events`}
      />
      <Kpi
        label="Most hostile"
        trend={<Sparkline before={[]} values={hostileTrend.map((d) => d.total)} color="var(--color-ink-3)" />}
        trendLabel={hostileTrend.length > 2 ? 'events per day' : undefined}
        icon={<Flame size={14} className="text-ink-3" />}
        loading={loading}
        value={
          pulse?.most_hostile_country ? (
            <CountryName display={pulse.most_hostile_display} code={pulse.most_hostile_country} />
          ) : (
            missing
          )
        }
        note={hostileTone != null ? `Average tone ${formatSigned(hostileTone)}` : 'Lowest average tone'}
      />
    </dl>
  );
};
