/** Status bar under the full map: the headline numbers the dashboard shows up top. */
import { useQuery } from '@tanstack/react-query';

import { apiService } from '../../services/api';
import { useStore } from '../../store/useStore';
import { formatPercent, formatSigned } from '../../lib/format';
import { toneLabel } from '../../lib/severity';

export const GlobalStatsTicker = ({ themeCategory }: { themeCategory: string | null }) => {
  const { dateRange, dateWindowReady, eventRootCodes, geoFilter } = useStore();

  const { data, isError } = useQuery({
    queryKey: ['global-pulse', dateRange[0], dateRange[1], eventRootCodes, geoFilter, themeCategory],
    queryFn: () => apiService.getGlobalPulse(dateRange[0], dateRange[1], eventRootCodes, geoFilter, themeCategory),
    enabled: dateWindowReady,
    staleTime: 60_000,
    refetchInterval: 60_000,
    retry: 1,
  });

  const items = data
    ? [
        ['Events', data.total_events_today.toLocaleString()],
        ['Conflict share', formatPercent(data.global_conflict_ratio)],
        [
          'Average tone',
          data.avg_global_tone != null
            ? `${formatSigned(data.avg_global_tone, 2)} ${toneLabel(data.avg_global_tone).toLowerCase()}`
            : '–',
        ],
        ['Most active', data.most_active_display ?? data.most_active_country ?? '–'],
        ['Most hostile', data.most_hostile_display ?? data.most_hostile_country ?? '–'],
      ]
    : [];

  return (
    <footer className="flex h-9 shrink-0 items-center border-t border-line bg-panel px-5 text-xs">
      {isError ? (
        <span className="text-ink-3">Global numbers didn’t load. Retrying every minute.</span>
      ) : (
        <dl className="flex gap-6 overflow-x-auto whitespace-nowrap [scrollbar-width:none]">
          {items.map(([label, value]) => (
            <div key={label} className="flex gap-2">
              <dt className="text-ink-3">{label}</dt>
              <dd className="font-medium text-ink tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      )}
    </footer>
  );
};
