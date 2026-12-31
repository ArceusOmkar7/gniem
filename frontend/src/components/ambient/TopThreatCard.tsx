/**
 * The five highest threat scores in the current window, refreshed every 2 min.
 * Selecting a row opens that country's dossier.
 */
import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowDown, ArrowUp } from 'lucide-react';

import { apiService } from '../../services/api';
import { useStore } from '../../store/useStore';
import { formatPercent, formatSigned } from '../../lib/format';
import { threatSeverity } from '../../lib/severity';
import type { AnomalyEntry, CountryDelta, ThreatCountryEntry } from '../../types';
import { CountryName } from '../ui/CountryName';
import { Panel, PanelMessage, SkeletonRows } from '../ui/Panel';

const ThreatRow = ({
  entry,
  delta,
  anomaly,
  selected,
  onClick,
}: {
  entry: ThreatCountryEntry;
  delta?: CountryDelta;
  anomaly?: AnomalyEntry;
  selected: boolean;
  onClick: () => void;
}) => {
  const severity = threatSeverity(entry.score);
  const change = delta?.score_delta ?? 0;
  const facts = [
    `${formatPercent(entry.conflict_ratio, 0)} conflict`,
    entry.avg_goldstein != null ? `Goldstein ${formatSigned(entry.avg_goldstein)}` : null,
    `${entry.total_events.toLocaleString()} events`,
  ].filter(Boolean);

  return (
    <li className="flex flex-1">
      <button
        type="button"
        onClick={onClick}
        aria-pressed={selected}
        className={`flex w-full flex-col justify-center rounded-control px-3 py-2 text-left transition-colors duration-150 hover:bg-hover ${
          selected ? 'bg-hover' : ''
        }`}
      >
        <span className="flex w-full items-baseline gap-2">
          <span className="flex min-w-0 text-ui font-medium text-ink">
            <CountryName display={entry.country_display} code={entry.country_code} />
          </span>
          {anomaly?.is_anomaly && <span className="shrink-0 text-xs text-caution">Anomaly</span>}
          <span className="ml-auto flex shrink-0 items-baseline gap-2 text-ui tabular-nums">
            {change !== 0 && (
              <span
                className={`flex items-center gap-0.5 text-xs ${change > 0 ? 'text-conflict' : 'text-good'}`}
                title={`Threat score ${change > 0 ? 'up' : 'down'} ${Math.abs(change)}`}
              >
                {change > 0 ? <ArrowUp size={11} /> : <ArrowDown size={11} />}
                {Math.abs(change)}
              </span>
            )}
            <span className={`text-xs ${severity.text}`}>{severity.label}</span>
            <span className="w-6 text-right text-sm font-semibold text-ink">{entry.score}</span>
          </span>
        </span>
        <span className="mt-1.5 block h-1 w-full rounded-full bg-raised">
          <span
            className={`block h-full rounded-full ${severity.bg}`}
            style={{ width: `${Math.min(100, Math.max(0, entry.score))}%` }}
          />
        </span>
        <span className="mt-1.5 flex flex-wrap gap-x-3 text-xs text-ink-3 tabular-nums">
          {facts.map((fact) => (
            <span key={fact}>{fact}</span>
          ))}
        </span>
      </button>
    </li>
  );
};

export const TopThreatCard = ({ className }: { className?: string }) => {
  const { setSelectedEvent, setSelectedCountry, selectedCountry, setTopThreats, dateRange, dateWindowReady, geoFilter } =
    useStore();

  const threatQuery = useQuery({
    queryKey: ['top-threat-countries', dateRange[0], dateRange[1], geoFilter],
    queryFn: () => apiService.getTopThreatCountries(5, dateRange[0], dateRange[1], geoFilter),
    enabled: dateWindowReady,
    staleTime: 120_000,
    refetchInterval: 120_000,
    retry: 1,
  });
  const deltasQuery = useQuery({
    queryKey: ['analytics-deltas'],
    queryFn: () => apiService.getDeltas(),
    staleTime: 3600_000,
    refetchInterval: 3600_000,
  });
  const anomalyQuery = useQuery({
    queryKey: ['anomalies'],
    queryFn: () => apiService.getAnomalies(),
    refetchInterval: 300_000,
  });

  const threats = threatQuery.data?.data;
  useEffect(() => {
    if (threats) setTopThreats(threats);
  }, [threats, setTopThreats]);

  const openDossier = (code: string) => {
    setSelectedEvent(null); // must precede setSelectedCountry
    setSelectedCountry(code);
  };

  return (
    <Panel title="Highest threat" note="score out of 100" className={className}>
      {threatQuery.isError ? (
        <PanelMessage title="Threat scores didn’t load" detail="They will retry within two minutes." />
      ) : !threats ? (
        <SkeletonRows rows={5} className="h-14" />
      ) : threats.length === 0 ? (
        <PanelMessage title="No scores for this range" detail="Widen the date range or clear a filter." />
      ) : (
        <ol className="flex min-h-0 flex-1 flex-col overflow-y-auto px-2 pb-3">
          {threats.map((entry) => (
            <ThreatRow
              key={entry.country_code}
              entry={entry}
              delta={deltasQuery.data?.data[entry.country_code]}
              anomaly={anomalyQuery.data?.data[entry.country_code]}
              selected={selectedCountry === entry.country_code}
              onClick={() => openDossier(entry.country_code)}
            />
          ))}
        </ol>
      )}
    </Panel>
  );
};
