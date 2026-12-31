/**
 * Countries whose last 24 hours are far above their own baseline, plus those the
 * nightly model flags as anomalous. Both endpoints are polled every 5 minutes.
 */
import type { ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';

import { apiService } from '../../services/api';
import { useStore } from '../../store/useStore';
import { CountryName } from '../ui/CountryName';
import { Panel, PanelMessage, SkeletonRows } from '../ui/Panel';

const POLL_MS = 300_000;

const AlertRow = ({
  name,
  value,
  detail,
  reason,
  onOpen,
}: {
  name: ReactNode;
  value: ReactNode;
  detail?: string;
  reason?: string | null;
  onOpen: () => void;
}) => (
  <li>
    <button
      type="button"
      onClick={onOpen}
      className="w-full rounded-control px-3 py-2.5 text-left transition-colors duration-150 hover:bg-hover"
    >
      <span className="flex items-baseline justify-between gap-3">
        <span className="flex min-w-0 text-ui font-medium text-ink">{name}</span>
        {value}
      </span>
      {detail && <span className="mt-0.5 block text-xs text-ink-3 tabular-nums">{detail}</span>}
      {reason && <span className="mt-0.5 block text-xs leading-relaxed text-ink-3">{reason}</span>}
    </button>
  </li>
);

export const SpikeAlertsCard = ({ className }: { className?: string }) => {
  const { setSelectedEvent, setSelectedCountry } = useStore();

  const spikeQuery = useQuery({
    queryKey: ['activity-spikes'],
    queryFn: () => apiService.getActivitySpikes(),
    refetchInterval: POLL_MS,
    staleTime: POLL_MS,
  });
  const anomalyQuery = useQuery({
    queryKey: ['anomalies'],
    queryFn: () => apiService.getAnomalies(),
    refetchInterval: POLL_MS,
    staleTime: POLL_MS,
  });

  const openDossier = (code: string) => {
    setSelectedEvent(null); // must precede setSelectedCountry
    setSelectedCountry(code);
  };

  const spikes = spikeQuery.data?.data ?? [];
  const anomalies = anomalyQuery.data?.data ?? {};
  const spiking = new Set(spikes.map((spike) => spike.country_code));
  const anomalyOnly = Object.entries(anomalies).filter(([code, entry]) => entry.is_anomaly && !spiking.has(code));
  const total = spikes.length + anomalyOnly.length;
  const loading = spikeQuery.isLoading || anomalyQuery.isLoading;

  return (
    <Panel title="Unusual activity" note={total > 0 ? `${total} countries, last 24 hr` : undefined} className={className}>
      {loading ? (
        <SkeletonRows rows={6} />
      ) : spikeQuery.isError && anomalyQuery.isError ? (
        <PanelMessage title="Alerts didn’t load" detail="They will retry in a few minutes." />
      ) : total === 0 ? (
        <PanelMessage title="Nothing unusual" detail="Every country is within its normal range for the last 24 hours." />
      ) : (
        <ul className="min-h-0 flex-1 scroll-fade overflow-y-auto px-2 pb-8">
          {spikes.map((spike) => (
            <AlertRow
              key={spike.country_code}
              name={<CountryName display={spike.country_display} code={spike.country_code} />}
              value={
                <span className="shrink-0 text-ui font-medium text-conflict tabular-nums">{spike.spike_ratio}× usual</span>
              }
              detail={`${spike.events_24h.toLocaleString()} events, ${spike.baseline_avg.toLocaleString()} on a typical day`}
              reason={anomalies[spike.country_code]?.is_anomaly ? anomalies[spike.country_code].reason : null}
              onOpen={() => openDossier(spike.country_code)}
            />
          ))}
          {anomalyOnly.map(([code, entry]) => (
            <AlertRow
              key={code}
              name={<CountryName display={entry.country_display} code={code} />}
              value={<span className="shrink-0 text-ui font-medium text-caution">Anomaly</span>}
              reason={entry.reason}
              onOpen={() => openDossier(code)}
            />
          ))}
        </ul>
      )}
    </Panel>
  );
};
