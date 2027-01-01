import { useQuery } from '@tanstack/react-query';

import { apiService } from '../services/api';
import { useStore } from '../store/useStore';
import { daysInRange, shiftDate } from '../lib/format';

/**
 * The equally long window just before the selected one. `range` is null when it
 * reaches past recent local data, so a comparison never causes a billed BigQuery scan.
 */
export function usePreviousWindow() {
  const { dateRange } = useStore();
  const health = useQuery({ queryKey: ['health'], queryFn: apiService.getHealth, staleTime: 60_000 });
  const days = daysInRange(dateRange[0], dateRange[1]);
  const start = shiftDate(dateRange[0], -days);
  const tier = health.data?.hot_tier;
  const lastDay = tier?.last_updated_at?.slice(0, 10);
  const firstDay = lastDay && tier ? shiftDate(lastDay, 1 - tier.coverage_days) : null;
  const range: [string, string] | null = firstDay && start >= firstDay ? [start, shiftDate(dateRange[0], -1)] : null;
  return { range, days };
}
