import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ExternalLink } from 'lucide-react';

import { apiService } from '../../services/api';
import { useStore } from '../../store/useStore';
import { useCountries } from '../../hooks/useCountries';
import { formatDay, formatSigned, hostname } from '../../lib/format';
import { CAMEO_ROOT_LABELS, cleanGkgTheme } from '../../lib/gdelt-lookups';
import { signText } from '../../lib/severity';
import type { Event } from '../../types';
import { CountryName } from '../ui/CountryName';
import { Panel, PanelMessage, SkeletonRows } from '../ui/Panel';

const LIMIT = 50;
const POPULAR_MENTIONS = 10;

type TrendingNewsFeedProps = {
  category: string;
  categoryLabel: string;
  themeCategory: string | null;
};

const describe = (event: Event) =>
  (event.event_root_code && CAMEO_ROOT_LABELS[event.event_root_code]) ||
  (event.themes?.[0] ? cleanGkgTheme(event.themes[0]) : 'Event');

export const TrendingNewsFeed = ({ category, categoryLabel, themeCategory }: TrendingNewsFeedProps) => {
  const { dateRange, eventRootCodes, geoFilter, selectedEventId, setSelectedEvent } = useStore();
  const { nameOf } = useCountries();
  const onlyPopular = category === 'POPULAR' || themeCategory === 'POPULAR_NEWS';

  const { data, isLoading, error } = useQuery({
    queryKey: ['global-events', dateRange[0], dateRange[1], eventRootCodes, geoFilter, themeCategory, LIMIT],
    queryFn: () =>
      apiService.getGlobalEvents(dateRange[0], dateRange[1], eventRootCodes, LIMIT, geoFilter, themeCategory),
    staleTime: 60_000,
  });

  const events = useMemo<Event[]>(() => {
    const all: Event[] = data?.data ?? [];
    if (!onlyPopular) return all;
    return all
      .filter((event) => Number(event.num_mentions ?? 0) > POPULAR_MENTIONS)
      .sort((a, b) => Number(b.num_mentions ?? 0) - Number(a.num_mentions ?? 0));
  }, [data, onlyPopular]);

  return (
    <Panel title={`${categoryLabel} events`} note={events.length > 0 ? `${events.length} shown` : undefined}>
      {isLoading ? (
        <SkeletonRows rows={6} className="h-12" />
      ) : error ? (
        <PanelMessage title="Events didn’t load" detail="Change a filter or reload to try again." />
      ) : events.length === 0 ? (
        <PanelMessage title="No events match these filters" detail="Widen the date range or clear a filter." />
      ) : (
        <div className="@container max-h-[30rem] scroll-fade overflow-y-auto pb-8">
          <div className="sticky top-0 z-10 hidden items-center gap-4 border-b border-line bg-panel px-5 py-2 text-xs text-ink-3 @3xl:flex">
            <span className="flex-1">Event</span>
            <span className="w-44">Source</span>
            <span className="w-14">Date</span>
            <span className="w-18 text-right">Mentions</span>
            <span className="w-18 text-right">Goldstein</span>
            <span className="w-12 text-right">Tone</span>
            <span className="w-8" />
          </div>
          <ul className="divide-y divide-line">
            {events.map((event) => (
              <li
                key={event.global_event_id}
                className={`relative flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-2.5 text-ui transition-colors duration-150 hover:bg-hover @3xl:flex-nowrap ${
                  selectedEventId === event.global_event_id ? 'bg-hover' : ''
                }`}
              >
                <div className="min-w-0 flex-1 basis-60">
                  {/* The button stretches over the row; the source link sits above it. */}
                  <button
                    type="button"
                    onClick={() => setSelectedEvent(event)}
                    className="block max-w-full truncate text-left font-medium text-ink before:absolute before:inset-0"
                  >
                    {describe(event)}
                  </button>
                  <span className="flex text-xs text-ink-2">
                    <CountryName display={nameOf(event.action_geo_country_code)} />
                  </span>
                </div>
                <span className="w-44 truncate text-ink-2">{hostname(event.source_url)}</span>
                <span className="w-14 text-ink-2 tabular-nums">{formatDay(event.sql_date)}</span>
                <span className="w-18 text-right text-ink tabular-nums">{event.num_mentions.toLocaleString()}</span>
                <span className={`w-18 text-right tabular-nums ${signText(event.goldstein_scale)}`}>
                  {event.goldstein_scale != null ? formatSigned(event.goldstein_scale) : '–'}
                </span>
                <span className="w-12 text-right text-ink-2 tabular-nums">
                  {event.avg_tone != null ? formatSigned(event.avg_tone) : '–'}
                </span>
                <span className="w-8">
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
        </div>
      )}
    </Panel>
  );
};
