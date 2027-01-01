import { useMemo, useState } from 'react';
import { useQueries, useQuery } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, ExternalLink } from 'lucide-react';

import { apiService } from '../../services/api';
import { useStore } from '../../store/useStore';
import { useCountries } from '../../hooks/useCountries';
import { useDateWindow } from '../../hooks/useDateWindow';
import { useDailyTrend } from '../../hooks/useDailyTrend';
import { useScopedGeo } from '../../hooks/useScopedGeo';
import { useUnusualActivity } from '../../hooks/useUnusualActivity';
import { formatDay, formatSigned, headlineFromUrl, hostname } from '../../lib/format';
import { eventLabel, shortEventLabel } from '../../lib/gdelt-lookups';
import type { Event } from '../../types';
import { CountryName } from '../ui/CountryName';
import { KINDS, KindMark, type Kind } from '../ui/KindMark';
import { PanelMessage, SkeletonRows } from '../ui/Panel';
import { ShowMore } from '../ui/ShowMore';

const FETCH_SIZE = 50;
/** Past this, a filter is the better tool. */
const MAX_ROWS = 1000;
/** On phones the list is part of the page, so it opens in steps. */
const PHONE_ROWS = 8;
const POPULAR_MENTIONS = 10;
/** Latest events per country while the unusual filter is on. */
const PER_COUNTRY = 15;

type TrendingNewsFeedProps = {
  category: string;
  /** "Events", or the category in words when one is selected. */
  title: string;
  themeCategory: string | null;
  className?: string;
};

type SortKey = 'sql_date' | 'num_mentions' | 'goldstein_scale';
type Sort = { key: SortKey; descending: boolean };

/** Shared by the header and the rows, so columns always line up. */
const GRID =
  'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3.5 px-4 sm:px-5 @xl:grid-cols-[minmax(0,1fr)_9.25rem_2.875rem_3.5rem_1.5rem] @4xl:grid-cols-[minmax(0,1fr)_9.25rem_7.25rem_2.875rem_3.5rem_3.625rem_1.5rem]';

const sortValue = (event: Event, key: SortKey) =>
  key === 'sql_date' ? Number(String(event.sql_date).replace(/\D/g, '')) : Number(event[key] ?? 0);

const kindOf = ({ goldstein_scale: score }: Event): Kind =>
  (score ?? 0) < -2 ? 'conflict' : (score ?? 0) > 2 ? 'cooperative' : 'neutral';

export const TrendingNewsFeed = ({ category, title, themeCategory, className = '' }: TrendingNewsFeedProps) => {
  const { dateRange, dateWindowReady, eventRootCodes, scope, selectedEventId, setSelectedEvent, onlyUnusual } = useStore();
  const geo = useScopedGeo();
  const { nameOf } = useCountries();
  const { data: trend } = useDailyTrend(themeCategory);
  const [sort, setSort] = useState<Sort>({ key: 'sql_date', descending: true });
  const [phoneRows, setPhoneRows] = useState(PHONE_ROWS);
  const [limit, setLimit] = useState(FETCH_SIZE);
  const onlyPopular = category === 'POPULAR' || themeCategory === 'POPULAR_NEWS';

  // The unusual filter covers several countries, and the API takes one at a time.
  const { countries: unusual } = useUnusualActivity();
  const { isCurrent } = useDateWindow();
  const byUnusual = onlyUnusual && isCurrent && !geo.countryCode && unusual.length > 0;
  const perCountry = useQueries({
    queries: (byUnusual ? unusual : []).map(({ code }) => ({
      queryKey: ['country-events', code, dateRange, eventRootCodes, themeCategory],
      queryFn: () =>
        apiService.getGlobalEvents(
          dateRange[0],
          dateRange[1],
          eventRootCodes,
          PER_COUNTRY,
          { countryCode: code, stateName: null, cityName: null },
          themeCategory
        ),
      staleTime: 60_000,
    })),
    combine: (results) => ({
      events: results.flatMap((result) => (result.data?.data ?? []) as Event[]),
      isLoading: results.some((result) => result.isLoading),
    }),
  });

  const { data, isLoading: worldLoading, isFetching, error } = useQuery({
    enabled: dateWindowReady && !byUnusual,
    queryKey: ['global-events', dateRange[0], dateRange[1], eventRootCodes, geo, themeCategory, limit],
    queryFn: () => apiService.getGlobalEvents(dateRange[0], dateRange[1], eventRootCodes, limit, geo, themeCategory),
    staleTime: 60_000,
    placeholderData: (previous) => previous,
  });

  const events = useMemo<Event[]>(() => {
    const all: Event[] = byUnusual ? perCountry.events : data?.data ?? [];
    const kept = onlyPopular ? all.filter((event) => Number(event.num_mentions ?? 0) > POPULAR_MENTIONS) : [...all];
    const direction = sort.descending ? -1 : 1;
    return kept.sort(
      (a, b) =>
        direction * (sortValue(a, sort.key) - sortValue(b, sort.key)) ||
        sortValue(b, 'num_mentions') - sortValue(a, 'num_mentions')
    );
  }, [data, byUnusual, perCountry.events, onlyPopular, sort]);
  const isLoading = byUnusual ? perCountry.isLoading : worldLoading;

  const mayHaveMore = !byUnusual && (data?.data?.length ?? 0) >= limit && limit < MAX_ROWS;
  const loadMore = () => {
    if (mayHaveMore) setLimit((value) => Math.min(value * 2, MAX_ROWS));
    setPhoneRows((value) => value + 12);
  };

  const total = (trend?.data ?? []).reduce((sum, day) => sum + day.total, 0);

  const heading = (key: SortKey, label: string, className = 'justify-end') => {
    const active = sort.key === key;
    const Arrow = sort.descending ? ArrowDown : ArrowUp;
    return (
      <button
        type="button"
        onClick={() => setSort({ key, descending: active ? !sort.descending : true })}
        className={`flex items-center gap-0.5 hover:text-ink ${className} ${active ? 'font-semibold text-ink' : ''}`}
        aria-label={`Sort by ${label.toLowerCase()}${active ? (sort.descending ? ', highest first' : ', lowest first') : ''}`}
      >
        {active && <Arrow size={12} />}
        {label}
      </button>
    );
  };

  const wide = 'hidden @4xl:block';
  const medium = 'hidden @xl:block';

  return (
    <section aria-label={title} className={`@container flex min-h-0 min-w-0 flex-col bg-panel ${className}`}>
      {/* The title sits in the first column heading, so the list starts a row sooner. */}
      <div className={`${GRID} h-11 shrink-0 border-b border-line text-xs text-ink-3`}>
        <span className="flex min-w-0 items-baseline gap-2 @max-xl:col-span-full">
          <h2 className="flex min-w-0 text-base font-semibold tracking-[-0.005em] text-ink">
            <span className="shrink-0">
              {title}
              {byUnusual && ` in ${unusual.length} unusual countries`}
            </span>
            {scope && (
              <span className="ml-[0.25em] flex min-w-0 gap-[0.25em]">
                in <CountryName display={nameOf(scope)} code={scope} />
              </span>
            )}
          </h2>
          {total > 0 && events.length > 0 && !byUnusual && (
            <span className="shrink-0 tabular-nums @max-xl:hidden">
              {Math.min(events.length, total).toLocaleString()} of {total.toLocaleString()}
            </span>
          )}
          {/* An open country swaps the Country column for Type, which says the same in words. */}
          {category === 'ALL' && !scope && !byUnusual && (
            <span
              className="ml-auto flex shrink-0 items-center gap-3 self-center @xl:ml-3"
              aria-hidden="true"
            >
              {(Object.keys(KINDS) as Kind[]).map((kind) => (
                <span key={kind} className="flex items-center gap-1.5">
                  <KindMark kind={kind} />
                  {kind === 'cooperative' ? 'Co-op' : KINDS[kind].label}
                </span>
              ))}
            </span>
          )}
        </span>
        <span className={medium}>{scope ? 'Type' : 'Country'}</span>
        <span className={wide}>Source</span>
        {heading('sql_date', 'Date', 'hidden justify-end @xl:flex')}
        {heading('num_mentions', 'Mentions', 'hidden justify-end @xl:flex')}
        {heading('goldstein_scale', 'Goldstein', 'hidden justify-end @4xl:flex')}
      </div>

      {isLoading || !dateWindowReady ? (
        <div className="pt-3">
          <SkeletonRows rows={6} className="h-6" />
        </div>
      ) : error ? (
        <PanelMessage title="Events didn’t load" detail="Change a filter or reload to try again." />
      ) : events.length === 0 ? (
        <PanelMessage title="No events match these filters" detail="Widen the date range or clear a filter." />
      ) : (
        <div className="min-h-0 flex-1 lg:overflow-y-auto">
          <ul className="@max-xl:divide-y @max-xl:divide-line @xl:py-1">
            {events.map((event, index) => {
              const headline = headlineFromUrl(event.source_url) ?? eventLabel(event);
              return (
                <li
                  key={event.global_event_id}
                  className={`${GRID} relative text-ui transition-colors duration-100 @max-xl:py-2.5 @xl:h-8 ${
                    index >= phoneRows ? 'max-lg:hidden' : ''
                  } ${selectedEventId === event.global_event_id ? 'bg-accent-soft' : 'hover:bg-hover'}`}
                >
                  <div className="flex min-w-0 gap-2.5 @xl:items-center">
                    <span className="flex h-5 items-center">
                      <KindMark kind={kindOf(event)} />
                    </span>
                    <div className="min-w-0">
                      {/* The button stretches over the row; the source link sits above it. */}
                      <button
                        type="button"
                        onClick={() => setSelectedEvent(event)}
                        title={headline}
                        className="max-w-full text-left font-medium text-ink before:absolute before:inset-0 @max-xl:line-clamp-2 @xl:truncate"
                      >
                        {headline}
                      </button>
                      <span className="mt-0.5 block truncate text-xs text-ink-3 @xl:hidden">
                        {scope ? shortEventLabel(event) : nameOf(event.action_geo_country_code)}, {formatDay(event.sql_date)},{' '}
                        {event.num_mentions.toLocaleString()} mentions
                      </span>
                    </div>
                  </div>
                  <span className={`${medium} min-w-0 truncate text-ink-2`}>
                    {scope ? shortEventLabel(event) : <CountryName display={nameOf(event.action_geo_country_code)} />}
                  </span>
                  <span className={`${wide} truncate text-ink-2`}>{hostname(event.source_url)}</span>
                  <span className={`${medium} text-right whitespace-nowrap text-ink-2 tabular-nums`}>{formatDay(event.sql_date)}</span>
                  <span className={`${medium} text-right text-ink tabular-nums`}>{event.num_mentions.toLocaleString()}</span>
                  <span className={`${wide} text-right text-ink-2 tabular-nums`}>
                    {event.goldstein_scale != null ? formatSigned(event.goldstein_scale) : '–'}
                  </span>
                  <span className="flex justify-end">
                    {event.source_url && (
                      <a
                        href={event.source_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="icon-button relative -mr-1.5 @xl:size-7"
                        aria-label={`Open the article on ${hostname(event.source_url)}`}
                        title="Open article"
                      >
                        <ExternalLink size={14} />
                      </a>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
          {(mayHaveMore || events.length > phoneRows) && (
            <ShowMore className={mayHaveMore ? '' : 'lg:hidden'} onClick={loadMore}>
              {isFetching ? 'Loading more' : 'Show more'}
            </ShowMore>
          )}
        </div>
      )}
    </section>
  );
};
