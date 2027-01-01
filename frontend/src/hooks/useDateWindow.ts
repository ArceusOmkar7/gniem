import { useCallback, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';

import { apiService } from '../services/api';
import { useStore } from '../store/useStore';
import { addDays, diffDays, parseIsoDay, resolveWindow, toIsoDay } from '../lib/dateWindow';

export const DATE_PRESETS: { label: string; days: number | null }[] = [
  { label: '1 day', days: 1 },
  { label: '3 days', days: 3 },
  { label: '7 days', days: 7 },
  { label: '14 days', days: 14 },
  { label: 'All', days: null },
];

/** The selected range as day indices into the locally available window. */
export function useDateWindow() {
  const { dateRange, setDateRange } = useStore();
  const health = useQuery({ queryKey: ['health'], queryFn: apiService.getHealth, staleTime: 60_000, retry: 1 });
  const tier = health.data?.hot_tier;
  const available = useMemo(
    () => resolveWindow(tier?.last_updated_at, tier?.coverage_days),
    [tier?.last_updated_at, tier?.coverage_days]
  );
  const last = (available?.totalDays ?? 1) - 1;

  const indexOf = (iso: string, fallback: number) => {
    const day = parseIsoDay(iso);
    return day && available ? Math.max(0, Math.min(last, diffDays(available.min, day))) : fallback;
  };
  const a = indexOf(dateRange[0], 0);
  const b = indexOf(dateRange[1], last);
  const start = Math.min(a, b);
  const end = Math.max(a, b);

  const select = useCallback(
    (from: number, to: number) => {
      if (!available) return;
      const clamp = (i: number) => Math.max(0, Math.min(last, i));
      setDateRange([
        toIsoDay(addDays(available.min, clamp(Math.min(from, to)))),
        toIsoDay(addDays(available.min, clamp(Math.max(from, to)))),
      ]);
    },
    [available, last, setDateRange]
  );
  const presetStart = (days: number | null) => (days == null ? 0 : Math.max(0, last - days + 1));

  return {
    available,
    isLoading: health.isLoading,
    /** Week-over-week changes and unusual activity only exist for the latest day. */
    isCurrent: !available || end === last,
    last,
    start,
    end,
    select,
    applyPreset: (days: number | null) => select(presetStart(days), last),
    isPreset: (days: number | null) => end === last && start === presetStart(days),
    dayAt: (index: number) => (available ? toIsoDay(addDays(available.min, index)) : ''),
  };
}
