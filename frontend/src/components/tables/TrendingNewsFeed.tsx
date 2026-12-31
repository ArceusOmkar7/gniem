import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, ExternalLink } from 'lucide-react';

import { apiService } from '../../services/api';
import { useStore } from '../../store/useStore';
import { useCountries } from '../../hooks/useCountries';
import { usePulse } from '../../hooks/usePulse';
import { formatDay, formatSigned, headlineFromUrl, hostname } from '../../lib/format';
import { eventLabel } from '../../lib/gdelt-lookups';
import type { Event } from '../../types';
import { CountryName } from '../ui/CountryName';
import { Panel, PanelMessage, SkeletonRows } from '../ui/Panel';
import { ShowMore } from '../ui/ShowMore';

const FETCH_SIZE = 50;
/** Past this, a filter is the better tool. */
const MAX_ROWS = 1000;
const PREVIEW = 6;
const PAGE = 10;
const POPULAR_MENTIONS = 10;

type TrendingNewsFeedProps = {
  category: string;
  title: string;
  themeCategory: string | null;
};

type SortKey = 'sql_date' | 'num_mentions' | 'goldstein_scale' | 'avg_tone';
type Sort = { key: SortKey; descending: boolean };

/** Shared by the header and the rows, so columns always line up. */
const GRID =
  'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 px-5 @lg:grid-cols-[minmax(0,1fr)_3.25rem_4.5rem_1.75rem] @3xl:grid-cols-[minmax(0,1fr)_8.75rem_3.25rem_4.5rem_4.5rem_2.5rem_1.75rem] @5xl:grid-cols-[minmax(0,1fr)_12rem_9.5rem_9.5rem_3.5rem_4.75rem_4.75rem_3rem_2rem]';

const sortValue = (event: Event, key: SortKey) =>
  key === 'sql_date' ? Number(String(event.sql_date).replace(/\D/g, '')) : Number(event[key] ?? 0);

/** Same three colours as the event mix: conflict, neutral, cooperative. */
const EventDot = ({ event }: { event: Event }) => {
  const score = event.goldstein_scale ?? 0;
  const color = score < -2 ? 'bg-conflict' : score > 2 ? 'bg-coop' : 'bg-neutral';
  return <span className={`size-2 shrink-0 rounded-full ${color}`} />;
};

export const TrendingNewsFeed = ({ category, title, themeCategory }: TrendingNewsFeedProps) => {
  const { dateRange, dateWindowReady, eventRootCodes, geoFilter, selectedEventId, setSelectedEvent } = useStore();
  const { nameOf } = useCountries();
  const { data: pulse } = usePulse(themeCategory);
  const [sort, setSort] = useState<Sort>({ key: 'sql_date', descending: true });
  const [shown, setShown] = useState(PREVIEW);
  const [limit, setLimit] = useState(FETCH_SIZE);
  const onlyPopular = category === 'POPULAR' || themeCategory === 'POPULAR_NEWS';

  const { data, isLoading, isFetching, error } = useQuery({
    enabled: dateWindowReady,
    queryKey: ['global-events', dateRange[0], dateRange[1], eventRootCodes, geoFilter, themeCategory, limit],
    queryFn: () =>
      apiService.getGlobalEvents(dateRange[0], dateRange[1], eventRootCodes, limit, geoFilter, themeCategory),
    staleTime: 60_000,
    placeholderData: (previous) => previous,
  });

  const events = useMemo<Event[]>(() => {
    const all: Event[] = data?.data ?? [];
    const shown = onlyPopular ? all.filter((event) => Number(event.num_mentions ?? 0) > POPULAR_MENTIONS) : [...all];
    const direction = sort.descending ? -1 : 1;
    return shown.sort(
      (a, b) =>
        direction * (sortValue(a, sort.key) - sortValue(b, sort.key)) ||
        sortValue(b, 'num_mentions') - sortValue(a, 'num_mentions')
    );
  }, [data, onlyPopular, sort]);

  const visible = events.slice(0, shown);
  const mayHaveMore = (data?.data?.length ?? 0) >= limit && limit < MAX_ROWS;
  const showMore = () => {
    if (shown + PAGE > events.length && mayHaveMore) setLimit((value) => Math.min(value * 2, MAX_ROWS));
    setShown((value) => value + PAGE);
  };

  const total = pulse?.total_events_today;
  const note =
    events.length === 0
      ? undefined
      : total && total > events.length
        ? `${visible.length} of ${total.toLocaleString()}${sort.key === 'sql_date' && sort.descending ? ', newest first' : ''}`
        : `${events.length} in this range`;
  const heading = (key: SortKey, label: string, className = 'justify-end') => {
    const active = sort.key === key;
    const Arrow = sort.descending ? ArrowDown : ArrowUp;
    return (
      <button
        type="button"
        onClick={() => setSort({ key, descending: active ? !sort.descending : true })}
        className={`flex items-center gap-1 hover:text-ink ${className} ${active ? 'font-medium text-ink' : ''}`}
        aria-label={`Sort by ${label.toLowerCase()}${active ? (sort.descending ? ', highest first' : ', lowest first') : ''}`}
      >
        <Arrow size={12} className={active ? '' : 'opacity-0'} />
        {label}
      </button>
    );
  };

  /** Date and mentions survive in a narrow table; the rest needs room. */
  const cell = (content: ReactNode, className: string, from: 'narrow' | 'wide' = 'wide') => (
    <span className={`hidden tabular-nums ${from === 'narrow' ? '@lg:block' : '@3xl:block'} ${className}`}>{content}</span>
  );

  return (
    <Panel title={title} note={note} className="h-full">
      {isLoading || !dateWindowReady ? (
        <SkeletonRows rows={6} className="h-11" />
      ) : error ? (
        <PanelMessage title="Events didn’t load" detail="Change a filter or reload to try again." />
      ) : events.length === 0 ? (
        <PanelMessage title="No events match these filters" detail="Widen the date range or clear a filter." />
      ) : (
        <div className="@container flex flex-1 flex-col">
          <div className={`${GRID} hidden border-b border-line pb-2 text-xs text-ink-3 @lg:grid`}>
            <span>Event</span>
            <span className="hidden @5xl:block">Type</span>
            <span className="hidden @5xl:block">Country</span>
            <span className="hidden @3xl:block">Source</span>
            {heading('sql_date', 'Date', '-ml-4 justify-start')}
            {heading('num_mentions', 'Mentions')}
            {heading('goldstein_scale', 'Goldstein', 'justify-end @max-3xl:hidden')}
            {heading('avg_tone', 'Tone', 'justify-end @max-3xl:hidden')}
            <span />
          </div>
          <ul className="divide-y divide-line">
            {visible.map((event) => (
              <li
                key={event.global_event_id}
                className={`${GRID} relative min-h-[3.375rem] py-2 text-ui @3xl:py-0 @5xl:h-11 transition-colors duration-150 ${
                  selectedEventId === event.global_event_id ? 'bg-accent-soft' : 'hover:bg-hover'
                }`}
              >
                <div className="min-w-0">
                  {/* The button stretches over the row; the source link sits above it. */}
                  <button
                    type="button"
                    onClick={() => setSelectedEvent(event)}
                    className="line-clamp-2 max-w-full text-left font-medium text-ink before:absolute before:inset-0 @3xl:line-clamp-1"
                  >
                    {headlineFromUrl(event.source_url) ?? eventLabel(event)}
                  </button>
                  <span className="mt-0.5 flex items-center gap-1.5 text-xs text-ink-3 @5xl:hidden">
                    <EventDot event={event} />
                    <span className="truncate">
                      <span className="@max-lg:hidden">{eventLabel(event)}, </span>
                      {nameOf(event.action_geo_country_code)}
                      <span className="@3xl:hidden">, {hostname(event.source_url)}</span>
                      <span className="@lg:hidden">, {formatDay(event.sql_date)}</span>
                    </span>
                  </span>
                </div>
                <span className="hidden min-w-0 items-center gap-2 text-ink-2 @5xl:flex">
                  <EventDot event={event} />
                  <span className="truncate">{eventLabel(event)}</span>
                </span>
                <span className="hidden min-w-0 text-ink-2 @5xl:flex">
                  <CountryName display={nameOf(event.action_geo_country_code)} />
                </span>
                {cell(hostname(event.source_url), 'truncate text-ink-2')}
                {cell(formatDay(event.sql_date), 'text-ink-2', 'narrow')}
                {cell(event.num_mentions.toLocaleString(), 'text-right text-ink', 'narrow')}
                {cell(event.goldstein_scale != null ? formatSigned(event.goldstein_scale) : '–', 'text-right text-ink-2')}
                {cell(event.avg_tone != null ? formatSigned(event.avg_tone) : '–', 'text-right text-ink-2')}
                <span className="flex justify-end">
                  {event.source_url && (
                    <a
                      href={event.source_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="icon-button relative"
                      aria-label={`Open the article on ${hostname(event.source_url)}`}
                      title="Open article"
                    >
                      <ExternalLink size={14} />
                    </a>
                  )}
                </span>
              </li>
            ))}
          </ul>
          {(visible.length < events.length || mayHaveMore) && (
            <ShowMore className="mt-auto" onClick={showMore}>
              {isFetching ? 'Loading more' : `Show ${PAGE} more`}
            </ShowMore>
          )}
        </div>
      )}
    </Panel>
  );
};
