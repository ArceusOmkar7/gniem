import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Area, AreaChart, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

import { apiService } from '../../services/api';
import { useDateWindow } from '../../hooks/useDateWindow';
import { useUnusualActivity } from '../../hooks/useUnusualActivity';
import { useDeltas, useThreats } from '../../hooks/useThreats';
import { useStore } from '../../store/useStore';
import { cleanGkgTheme, eventLabel } from '../../lib/gdelt-lookups';
import { formatCompact, formatDate, formatDay, formatName, formatPercent, formatSigned, headlineFromUrl, hostname, shiftDate } from '../../lib/format';
import { signText, threatParts, threatSeverity } from '../../lib/severity';
import type { Event } from '../../types';
import { PanelMessage } from '../ui/Panel';
import { axisProps, cursorProps, yAxis } from '../../lib/chart';
import { ChartTooltip } from '../ui/ChartTooltip';
import { UnusualMark } from '../ui/UnusualTag';
import { InfoTip } from '../ui/InfoTip';
import { GLOSSARY } from '../../lib/glossary';
import { PanelSection, Tag } from './PanelSection';

type NamedCount = { name: string; count: number };
type CountPoint = { date: string; count: number };
type ForecastDatum = { date: string; observed?: number; predicted?: number; band?: [number, number] };

const HALF_HOUR = 1000 * 60 * 30;
/** Recent days drawn before the forecast. Always inside local data, so never a billed query. */
const HISTORY_DAYS = 21;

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
        point.observed != null
          ? [{ label: 'Observed', value: (point.observed ?? 0).toLocaleString(), color: 'var(--color-conflict)' }]
          : [
              { label: 'Expected', value: Math.round(point.predicted ?? 0).toLocaleString(), color: 'var(--color-conflict)' },
              { label: 'Likely range', value: (point.band ?? []).map((v) => Math.round(v).toLocaleString()).join(' – ') },
            ]
      }
    />
  );
};

export const RegionalDossier = ({ countryCode }: { countryCode: string }) => {
  const { dateRange, dateWindowReady, geoFilter, setSelectedEvent } = useStore();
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
  const forecastStart = forecastQuery.data?.predictions?.[0]?.date;
  const historyQuery = useQuery({
    queryKey: ['regional-conflict-history', countryCode, forecastStart],
    queryFn: () =>
      apiService.getDailyTrend(shiftDate(forecastStart!, -HISTORY_DAYS), shiftDate(forecastStart!, -1), null, {
        countryCode,
        stateName: null,
        cityName: null,
      }),
    enabled: enabled && !!forecastStart,
    staleTime: HALF_HOUR,
  });
  const briefingsQuery = useQuery({
    queryKey: ['regional-briefings'],
    queryFn: () => apiService.getBriefings(),
    staleTime: HALF_HOUR,
    refetchInterval: HALF_HOUR,
    retry: 1,
  });

  const { threats } = useThreats();
  const change = useDeltas()?.[countryCode]?.score_delta;
  const rank = (threats ?? []).findIndex((entry) => entry.country_code === countryCode) + 1;

  const forecast = useMemo<ForecastDatum[]>(() => {
    const predictions = forecastQuery.data?.predictions ?? [];
    if (predictions.length === 0) return [];
    const firstDay = predictions[0].date;
    const observed = (historyQuery.data?.data ?? [])
      .filter((day) => day.date < firstDay)
      .map((day): ForecastDatum => ({ date: day.date, observed: day.conflict }));
    // Start the forecast from the last real value, so the two lines meet.
    const last = observed[observed.length - 1];
    if (last && last.observed != null) {
      last.predicted = last.observed;
      last.band = [last.observed, last.observed];
    }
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

  const lastObserved = forecast.filter((day) => day.observed != null).pop()?.date;
  const forecastTicks = forecastStart ? [-15, -1, 13, 27].map((days) => shiftDate(forecastStart, days)) : undefined;
  const briefing = briefingsQuery.data?.data?.[countryCode.toUpperCase()];
  const counts = ((countsQuery.data?.data ?? []) as CountPoint[]).slice(-14);
  const themes = uniqueByName(statsQuery.data?.top_themes);
  const people = uniqueByName(statsQuery.data?.top_persons);
  const organizations = uniqueByName(statsQuery.data?.top_organizations);
  const events = (eventsQuery.data?.data ?? []) as Event[];
  const risk = riskQuery.data;
  const severity = risk ? threatSeverity(risk.score) : null;
  const parts = risk ? threatParts(risk.conflict_ratio, risk.avg_goldstein, risk.avg_tone) : null;
  const { isCurrent } = useDateWindow();
  const { countries: unusualCountries } = useUnusualActivity();
  const unusual = isCurrent ? unusualCountries.find((entry) => entry.code === countryCode) : undefined;

  return (
    <>
      <PanelSection title="Threat score" info={<InfoTip label="threat score">{GLOSSARY.threat}</InfoTip>}>
        {risk && severity ? (
          <>
            <div className="flex items-baseline gap-2.5">
              <span className="text-4xl leading-none font-semibold tracking-[-0.03em] text-ink tabular-nums">{risk.score}</span>
              <span className={`rounded-control px-2 py-0.5 text-ui font-semibold ${severity.text} ${severity.pill}`}>
                {severity.label}
              </span>
              <span className="ml-auto text-right text-xs text-ink-2">
                {rank === 1 ? 'Highest of all countries' : rank > 1 ? `Ranked ${rank} of ${threats?.length}` : ''}
                {change != null && change !== 0 && (
                  <span className="block text-ink-3 tabular-nums">
                    {change > 0 ? 'Up' : 'Down'} {Math.abs(change)} in 7 days
                  </span>
                )}
              </span>
            </div>
            <div className="relative mt-4 h-1.5 rounded-full bg-raised">
              <div className={`h-full rounded-full ${severity.bg}`} style={{ width: `${risk.score}%` }} />
              {[51, 71].map((cut) => (
                <span
                  key={cut}
                  title={cut === 51 ? 'Elevated from 51' : 'Critical from 71'}
                  className="absolute -inset-y-0.5 w-0.5 bg-panel"
                  style={{ left: `${cut}%` }}
                />
              ))}
            </div>
            <dl className="mt-4 grid grid-cols-3 gap-4">
              {[
                { label: 'Conflict share', value: formatPercent(risk.conflict_ratio, 0), part: parts!.conflict },
                {
                  label: 'Goldstein',
                  value: risk.avg_goldstein != null ? formatSigned(risk.avg_goldstein) : '–',
                  part: parts!.goldstein,
                },
                { label: 'Tone', value: risk.avg_tone != null ? formatSigned(risk.avg_tone) : '–', part: parts!.tone },
              ].map(({ label, value, part }) => (
                <div key={label}>
                  <dt className="text-xs text-ink-3">{label}</dt>
                  <dd className="mt-0.5 text-sm font-medium text-ink tabular-nums">{value}</dd>
                  <dd className="text-xs text-ink-3 tabular-nums">
                    adds {Math.round(part.points)} of {part.of}
                  </dd>
                </div>
              ))}
            </dl>
            {unusual && (
              <p className="mt-4 flex items-start gap-2 border-t border-line pt-3 text-ui text-ink-2">
                <UnusualMark className="mt-0.5 size-4" />
                {unusual.spike
                  ? `Unusual today: ${unusual.spike.events.toLocaleString()} events in 24 hours, ${unusual.spike.baseline.toLocaleString()} on a typical day.`
                  : `Unusual today: ${(unusual.reason ?? 'pattern differs from the last 90 days').replace(/^[A-Z]/, (c) => c.toLowerCase())}.`}
              </p>
            )}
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

      <PanelSection title="Events per day" className="lg:hidden">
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
                <YAxis {...axisProps} {...yAxis(counts.map((d) => d.count))} tickFormatter={formatCompact} width={40} />
                <Tooltip content={<CountTooltip />} cursor={cursorProps} isAnimationActive={false} />
                <Area
                  type="linear"
                  dataKey="count"
                  stroke="var(--color-accent)"
                  strokeWidth={1.75}
                  fill="var(--color-accent)"
                  fillOpacity={0.18}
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
                <ComposedChart data={forecast} margin={{ top: 6, right: 14, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke="var(--color-line)" vertical={false} />
                  <XAxis {...axisProps} dataKey="date" tickFormatter={formatDay} tickMargin={6} ticks={forecastTicks} interval={0} />
                  <YAxis {...axisProps} {...yAxis(forecast.map((d) => d.band?.[1] ?? d.observed ?? 0))} tickFormatter={formatCompact} width={40} />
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
                    <ReferenceLine x={lastObserved ?? forecastStart} stroke="var(--color-ink-3)" label={{ value: 'Today', position: 'insideTopLeft', fill: 'var(--color-ink-3)', fontSize: 12 }} />
                  )}
                  <Line
                    type="linear"
                    dataKey="observed"
                    stroke="var(--color-conflict)"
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
