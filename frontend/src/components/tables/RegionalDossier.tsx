import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Area, AreaChart, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

import { apiService } from '../../services/api';
import { useStore } from '../../store/useStore';
import { cleanGkgTheme, eventLabel } from '../../lib/gdelt-lookups';
import { formatCompact, formatDate, formatDay, formatName, formatPercent, formatSigned, headlineFromUrl, hostname } from '../../lib/format';
import { signText, threatSeverity } from '../../lib/severity';
import type { Event } from '../../types';
import { PanelMessage } from '../ui/Panel';
import { axisProps, cursorProps } from '../../lib/chart';
import { ChartTooltip } from '../ui/ChartTooltip';
import { InfoTip } from '../ui/InfoTip';
import { GLOSSARY } from '../../lib/glossary';
import { PanelSection, Tag } from './PanelSection';

type NamedCount = { name: string; count: number };
type CountPoint = { date: string; count: number };
type ForecastDatum = { date: string; observed?: number; predicted?: number; band?: [number, number] };

const HALF_HOUR = 1000 * 60 * 30;

const uniqueByName = (items: NamedCount[] | undefined) => [
  ...new Map((items ?? []).map((item) => [item.name, item])).values(),
];

const CountTooltip = ({ active, payload }: { active?: boolean; payload?: { payload: CountPoint }[] }) => {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;
  return (
    <ChartTooltip
      title={formatDate(point.date)}
      rows={[{ label: 'Events', value: point.count.toLocaleString(), color: 'var(--color-accent)' }]}
    />
  );
};

const ForecastTooltip = ({ active, payload }: { active?: boolean; payload?: { payload: ForecastDatum }[] }) => {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;
  return (
    <ChartTooltip
      title={formatDate(point.date)}
      rows={
        point.predicted == null
          ? [{ label: 'Observed', value: (point.observed ?? 0).toLocaleString(), color: 'var(--color-ink-2)' }]
          : [
              { label: 'Expected', value: Math.round(point.predicted).toLocaleString(), color: 'var(--color-conflict)' },
              { label: 'Likely range', value: (point.band ?? []).map((v) => Math.round(v).toLocaleString()).join(' – ') },
            ]
      }
    />
  );
};

export const RegionalDossier = ({ countryCode }: { countryCode: string }) => {
  const { dateRange, dateWindowReady, geoFilter, topThreats, setSelectedEvent } = useStore();
  const enabled = dateWindowReady;

  const statsQuery = useQuery({
    queryKey: ['regional-stats', countryCode, dateRange],
    queryFn: () => apiService.getRegionalStats(countryCode, dateRange[0], dateRange[1], geoFilter),
    enabled,
  });
  const eventsQuery = useQuery({
    queryKey: ['regional-events', countryCode, dateRange],
    queryFn: () => apiService.getEventsByRegion(countryCode, dateRange[0], dateRange[1], 10, geoFilter),
    enabled,
  });
  const riskQuery = useQuery({
    queryKey: ['regional-risk-score', countryCode, dateRange],
    queryFn: () => apiService.getRiskScore(countryCode, dateRange[0], dateRange[1], geoFilter),
    enabled,
  });
  const countsQuery = useQuery({
    queryKey: ['regional-event-counts', countryCode, dateRange],
    queryFn: () => apiService.getEventCounts(countryCode, dateRange[0], dateRange[1], geoFilter),
    enabled,
  });
  const forecastQuery = useQuery({
    queryKey: ['regional-forecast', countryCode],
    queryFn: () => apiService.getForecast(countryCode),
    enabled,
    staleTime: HALF_HOUR, // computed nightly
  });
  // Observed conflict events, so the forecast has something to be compared with.
  const historyQuery = useQuery({
    queryKey: ['regional-conflict-history', countryCode, dateRange],
    queryFn: () =>
      apiService.getDailyTrend(dateRange[0], dateRange[1], null, { countryCode, stateName: null, cityName: null }),
    enabled,
  });
  const briefingsQuery = useQuery({
    queryKey: ['regional-briefings'],
    queryFn: () => apiService.getBriefings(),
    staleTime: HALF_HOUR,
    refetchInterval: HALF_HOUR,
    retry: 1,
  });

  const topMedian = useMemo(() => {
    if (!topThreats?.length) return null;
    const scores = topThreats.map((t) => t.score).sort((a, b) => a - b);
    const mid = Math.floor(scores.length / 2);
    return scores.length % 2 ? scores[mid] : (scores[mid - 1] + scores[mid]) / 2;
  }, [topThreats]);

  const forecast = useMemo<ForecastDatum[]>(() => {
    const predictions = forecastQuery.data?.predictions ?? [];
    if (predictions.length === 0) return [];
    const firstDay = predictions[0].date;
    const observed = (historyQuery.data?.data ?? [])
      .filter((day) => day.date < firstDay)
      .map((day): ForecastDatum => ({ date: day.date, observed: day.conflict }));
    return [
      ...observed,
      ...predictions.map((p) => ({
        date: p.date,
        predicted: Math.max(0, p.predicted_count),
        band: [Math.max(0, p.lower_bound ?? p.predicted_count), Math.max(0, p.upper_bound ?? p.predicted_count)] as [
          number,
          number,
        ],
      })),
    ];
  }, [forecastQuery.data, historyQuery.data]);
  const forecastStart = forecastQuery.data?.predictions?.[0]?.date;

  const briefing = briefingsQuery.data?.data?.[countryCode.toUpperCase()];
  const counts = ((countsQuery.data?.data ?? []) as CountPoint[]).slice(-14);
  const themes = uniqueByName(statsQuery.data?.top_themes);
  const people = uniqueByName(statsQuery.data?.top_persons);
  const organizations = uniqueByName(statsQuery.data?.top_organizations);
  const events = (eventsQuery.data?.data ?? []) as Event[];
  const risk = riskQuery.data;
  const severity = risk ? threatSeverity(risk.score) : null;

  return (
    <>
      <PanelSection title="Threat score" info={<InfoTip label="threat score">{GLOSSARY.threat}</InfoTip>}>
        {risk && severity ? (
          <>
            <div className="flex items-baseline gap-2.5">
              <span className="text-4xl leading-none font-semibold tracking-[-0.03em] text-ink tabular-nums">{risk.score}</span>
              <span className={`text-sm font-medium ${severity.text}`}>{severity.label}</span>
              {topMedian !== null && (
                <span className="ml-auto text-xs text-ink-3">
                  {risk.score > topMedian
                    ? 'Above most of the top five'
                    : risk.score < topMedian
                      ? 'Below most of the top five'
                      : 'Middle of the top five'}
                </span>
              )}
            </div>
            <div className="mt-4 h-1.5 rounded-full bg-raised">
              <div className={`h-full rounded-full ${severity.bg}`} style={{ width: `${risk.score}%` }} />
            </div>
            <dl className="mt-4 grid grid-cols-3 gap-4">
              {[
                ['Conflict', formatPercent(risk.conflict_ratio, 0)],
                ['Goldstein', risk.avg_goldstein != null ? formatSigned(risk.avg_goldstein) : '–'],
                ['Events', formatCompact(risk.total_events)],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs text-ink-3">{label}</dt>
                  <dd className="mt-0.5 text-sm font-medium text-ink tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>
          </>
        ) : riskQuery.isError ? (
          <p className="text-ui text-ink-2">The score didn’t load. Reopen this country to try again.</p>
        ) : (
          <div className="skeleton h-24" />
        )}
      </PanelSection>

      <PanelSection title="Nightly briefing" note={briefing && `AI generated, ${formatDate(briefing.generated_at)}`}>
        {briefing ? (
          <p className="text-sm leading-relaxed text-pretty text-ink-2">{briefing.briefing}</p>
        ) : briefingsQuery.isLoading ? (
          <div className="skeleton h-20" />
        ) : (
          <p className="text-ui leading-relaxed text-ink-2">
            No briefing for this country yet. They are written overnight for the most active countries.
          </p>
        )}
      </PanelSection>

      <PanelSection title="Events per day">
        {countsQuery.isLoading ? (
          <div className="skeleton h-40" />
        ) : counts.length === 0 ? (
          <PanelMessage title="No daily counts in this range" />
        ) : (
          <div className="-ml-2 h-40">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={counts} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="var(--color-line)" vertical={false} />
                <XAxis {...axisProps} dataKey="date" tickFormatter={formatDay} tickMargin={6} minTickGap={28} />
                <YAxis {...axisProps} tickFormatter={formatCompact} width={40} tickCount={4} />
                <Tooltip content={<CountTooltip />} cursor={cursorProps} isAnimationActive={false} />
                <Area
                  type="linear"
                  dataKey="count"
                  stroke="var(--color-accent)"
                  strokeWidth={1.75}
                  fill="var(--color-accent)"
                  fillOpacity={0.1}
                  dot={{ r: 2.5, fill: 'var(--color-accent)', strokeWidth: 0, fillOpacity: 1 }}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </PanelSection>

      <PanelSection
        title="Conflict forecast"
        note={forecastQuery.data && `Next ${forecastQuery.data.horizon_days} days, ${formatName(forecastQuery.data.model_type)}`}
      >
        {forecastQuery.isLoading ? (
          <div className="skeleton h-40" />
        ) : forecast.length === 0 ? (
          <p className="text-ui leading-relaxed text-ink-2">
            No forecast for this country yet. Forecasts are computed by the nightly job.
          </p>
        ) : (
          <>
            <div className="-ml-2 h-40">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={forecast} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke="var(--color-line)" vertical={false} />
                  <XAxis {...axisProps} dataKey="date" tickFormatter={formatDay} tickMargin={6} minTickGap={28} />
                  <YAxis {...axisProps} tickFormatter={formatCompact} width={40} tickCount={4} />
                  <Tooltip content={<ForecastTooltip />} cursor={cursorProps} isAnimationActive={false} />
                  <Area
                    type="linear"
                    dataKey="band"
                    stroke="none"
                    fill="var(--color-conflict)"
                    fillOpacity={0.14}
                    activeDot={false}
                    isAnimationActive={false}
                  />
                  {forecastStart && (
                    <ReferenceLine x={forecastStart} stroke="var(--color-line-strong)" strokeDasharray="3 3" />
                  )}
                  <Line
                    type="linear"
                    dataKey="observed"
                    stroke="var(--color-ink-2)"
                    strokeWidth={1.75}
                    dot={false}
                    isAnimationActive={false}
                  />
                  <Line
                    type="linear"
                    dataKey="predicted"
                    stroke="var(--color-conflict)"
                    strokeWidth={1.75}
                    strokeDasharray="5 3"
                    dot={false}
                    isAnimationActive={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
            <p className="mt-2 text-xs text-ink-3">Conflict events per day: observed (solid), expected (dashed) and the likely range (shaded).</p>
          </>
        )}
      </PanelSection>

      {statsQuery.isLoading ? (
        <PanelSection title="In the coverage">
          <div className="skeleton h-32" />
        </PanelSection>
      ) : statsQuery.isError ? (
        <PanelSection title="In the coverage">
          <p className="text-ui text-ink-2">Themes and names didn’t load. Reopen this country to try again.</p>
        </PanelSection>
      ) : (
        <>
          {themes.length > 0 && (
            <PanelSection title="Top themes">
              <div className="flex flex-wrap gap-1.5">
                {themes.map((theme) => (
                  <Tag key={theme.name} count={theme.count}>
                    {cleanGkgTheme(theme.name)}
                  </Tag>
                ))}
              </div>
            </PanelSection>
          )}
          <NamedList title="People" items={people} />
          <NamedList title="Organizations" items={organizations} />
        </>
      )}

      <PanelSection title="Top events">
        {eventsQuery.isLoading ? (
          <div className="skeleton h-32" />
        ) : events.length === 0 ? (
          <p className="text-ui text-ink-2">No single events are stored for this range.</p>
        ) : (
          <ul className="-mx-3">
            {events.map((event) => (
              <li key={event.global_event_id}>
                <button
                  type="button"
                  onClick={() => setSelectedEvent(event)}
                  className="flex w-full items-center gap-4 row px-3 py-2 text-left"
                >
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 text-ui font-medium text-ink">
                      {headlineFromUrl(event.source_url) ?? eventLabel(event)}
                    </span>
                    <span className="mt-0.5 block truncate text-xs text-ink-3">
                      {eventLabel(event)}, {hostname(event.source_url)}
                    </span>
                  </span>
                  <span
                    className={`text-ui font-medium tabular-nums ${signText(event.goldstein_scale)}`}
                    title="Goldstein scale"
                  >
                    {formatSigned(event.goldstein_scale ?? 0)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </PanelSection>
    </>
  );
};

const NamedList = ({ title, items }: { title: string; items: NamedCount[] }) =>
  items.length === 0 ? null : (
    <PanelSection title={title} note="mentions">
      <ol className="flex flex-col">
        {items.map((item) => (
          <li key={item.name} className="flex items-baseline justify-between gap-4 py-1 text-ui">
            <span className="truncate text-ink">{formatName(item.name)}</span>
            <span className="text-ink-2 tabular-nums">{item.count.toLocaleString()}</span>
          </li>
        ))}
      </ol>
    </PanelSection>
  );
