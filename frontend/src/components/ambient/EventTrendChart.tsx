import { useQuery } from '@tanstack/react-query';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';

import { useStore } from '../../store/useStore';
import { apiService } from '../../services/api';
import { formatCompact, formatDate, formatDay, formatPercent } from '../../lib/format';
import { Panel, PanelMessage } from '../ui/Panel';
import { axisProps, cursorProps } from '../../lib/chart';
import { ChartTooltip } from '../ui/ChartTooltip';

const SERIES = [
  { key: 'total', label: 'All events', color: 'var(--color-accent)' },
  { key: 'conflict', label: 'Conflict', color: 'var(--color-conflict)' },
] as const;

type TrendPoint = { date: string; total: number; conflict: number };

const TrendTooltip = ({ active, payload }: { active?: boolean; payload?: { payload: TrendPoint }[] }) => {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;
  return (
    <ChartTooltip
      title={formatDate(point.date)}
      rows={[
        ...SERIES.map((s) => ({ label: s.label, value: point[s.key].toLocaleString(), color: s.color })),
        { label: 'Conflict share', value: point.total ? formatPercent(point.conflict / point.total) : '–' },
      ]}
    />
  );
};

export const EventTrendChart = ({
  themeCategory,
  className,
}: {
  themeCategory: string | null;
  className?: string;
}) => {
  const { dateRange, dateWindowReady, eventRootCodes, geoFilter } = useStore();

  const { data, isError } = useQuery({
    queryKey: ['daily-trend', dateRange, eventRootCodes, geoFilter, themeCategory],
    queryFn: () => apiService.getDailyTrend(dateRange[0], dateRange[1], eventRootCodes, geoFilter, themeCategory),
    enabled: dateWindowReady,
    staleTime: 60_000,
  });

  const showDots = (data?.data.length ?? 0) <= 31;

  return (
    <Panel
      title="Event volume"
      note="per day"
      className={className}
      actions={
        <ul className="flex items-center gap-4 text-xs text-ink-2">
          {SERIES.map((s) => (
            <li key={s.key} className="flex items-center gap-2">
              <span className="h-0.5 w-3 rounded-full" style={{ background: s.color }} />
              {s.label}
            </li>
          ))}
        </ul>
      }
    >
      <div className="flex min-h-64 flex-1 flex-col pr-5 pb-4 pl-2">
        {isError ? (
          <PanelMessage title="Event volume didn’t load" detail="It will retry on the next refresh." />
        ) : !data ? (
          <div className="skeleton mt-1 mb-1 ml-3 flex-1" />
        ) : data.data.length === 0 ? (
          <PanelMessage title="No events match these filters" detail="Widen the date range or clear a filter." />
        ) : (
          <ResponsiveContainer width="100%" height="100%" minHeight={240}>
            <AreaChart data={data.data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
              <CartesianGrid stroke="var(--color-line)" vertical={false} />
              <XAxis
                {...axisProps}
                dataKey="date"
                tickFormatter={formatDay}
                tickMargin={8}
                minTickGap={32}
                interval="preserveStartEnd"
              />
              <YAxis {...axisProps} tickFormatter={formatCompact} width={48} tickCount={5} />
              <Tooltip content={<TrendTooltip />} cursor={cursorProps} isAnimationActive={false} />
              {SERIES.map((s) => (
                <Area
                  key={s.key}
                  type="linear"
                  dataKey={s.key}
                  stroke={s.color}
                  strokeWidth={1.75}
                  fill={s.color}
                  fillOpacity={0.1}
                  dot={showDots ? { r: 2.5, fill: s.color, strokeWidth: 0, fillOpacity: 1 } : false}
                  activeDot={{ r: 3.5, fill: s.color, stroke: 'var(--color-panel)', strokeWidth: 2 }}
                  isAnimationActive={false}
                />
              ))}
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </Panel>
  );
};
