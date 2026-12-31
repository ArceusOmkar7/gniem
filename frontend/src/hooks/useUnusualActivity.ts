import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';

import { apiService } from '../services/api';

const POLL_MS = 300_000;

export type UnusualCountry = {
  code: string;
  display?: string;
  /** Set when the last 24 hours are well above the country's own baseline. */
  spike?: { ratio: number; events: number; baseline: number };
  /** Set when the nightly model flags the country. */
  reason?: string | null;
};

/**
 * One definition of "unusual" for the whole app: a volume spike, a model flag,
 * or both. The alert list, the threat list and the maps all read it from here.
 */
export function useUnusualActivity() {
  const options = { refetchInterval: POLL_MS, staleTime: POLL_MS };
  const spikes = useQuery({ queryKey: ['activity-spikes'], queryFn: () => apiService.getActivitySpikes(), ...options });
  const anomalies = useQuery({ queryKey: ['anomalies'], queryFn: () => apiService.getAnomalies(), ...options });

  const countries = useMemo<UnusualCountry[]>(() => {
    const flagged = anomalies.data?.data ?? {};
    const list: UnusualCountry[] = (spikes.data?.data ?? []).map((spike) => ({
      code: spike.country_code,
      display: spike.country_display,
      spike: { ratio: spike.spike_ratio, events: spike.events_24h, baseline: spike.baseline_avg },
      reason: flagged[spike.country_code]?.is_anomaly ? flagged[spike.country_code].reason : null,
    }));
    const listed = new Set(list.map((country) => country.code));
    for (const [code, entry] of Object.entries(flagged)) {
      if (entry.is_anomaly && !listed.has(code)) list.push({ code, display: entry.country_display, reason: entry.reason });
    }
    return list;
  }, [spikes.data, anomalies.data]);

  const codes = useMemo(() => new Set(countries.map((country) => country.code)), [countries]);

  return {
    countries,
    codes,
    isLoading: spikes.isLoading || anomalies.isLoading,
    isError: spikes.isError && anomalies.isError,
  };
}
