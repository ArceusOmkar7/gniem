/**
 * The five highest threat scores in the current window, refreshed every 2 min.
 * Selecting a row opens that country's dossier.
 */
import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';

import { apiService } from '../../services/api';
import { useStore } from '../../store/useStore';
import { useUnusualActivity } from '../../hooks/useUnusualActivity';
import { formatPercent, formatSigned } from '../../lib/format';
import { threatSeverity } from '../../lib/severity';
import type { CountryDelta, ThreatCountryEntry } from '../../types';
import { InfoTip } from '../ui/InfoTip';
import { GLOSSARY } from '../../lib/glossary';
import { CountryName } from '../ui/CountryName';
import { Panel, PanelMessage, SkeletonRows } from '../ui/Panel';
import { UnusualTag } from '../ui/UnusualTag';

const ThreatRow = ({
  entry,
  delta,
  unusual,
  selected,
  onClick,
}: {
  entry: ThreatCountryEntry;
  delta?: CountryDelta;
  unusual: boolean;
  selected: boolean;
  onClick: () => void;
}) => {
  const severity = threatSeverity(entry.score);
  const change = delta?.score_delta;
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
        className="row flex w-full flex-col justify-center px-3 py-2 text-left"
      >
        <span className="flex w-full items-baseline gap-2">
          <span className="flex min-w-0 text-ui font-medium text-ink">
            <CountryName display={entry.country_display} code={entry.country_code} />
          </span>
          {unusual && <UnusualTag />}
          <span className="ml-auto grid shrink-0 grid-cols-[1.25rem_4.25rem_1.75rem] items-baseline text-right text-xs tabular-nums">
            <span className="text-ink-2" title="Change since the week before">
              {change == null ? '–' : formatSigned(change, 0)}
            </span>
            <span className={severity.text}>{severity.label}</span>
            <span className="text-sm font-semibold text-ink">{entry.score}</span>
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
  const { codes: unusualCodes } = useUnusualActivity();

  const threats = threatQuery.data?.data;
  useEffect(() => {
    if (threats) setTopThreats(threats);
  }, [threats, setTopThreats]);

  const openDossier = (code: string) => {
    setSelectedEvent(null); // must precede setSelectedCountry
    setSelectedCountry(code);
  };

  return (
    <Panel title="Highest threat"
      note="with 7-day change"
      info={<InfoTip label="threat score">{GLOSSARY.threat}</InfoTip>}
      className={className}>
      {threatQuery.isError ? (
        <PanelMessage title="Threat scores didn’t load" detail="They will retry within two minutes." />
      ) : !threats ? (
        <SkeletonRows rows={5} className="h-14" />
      ) : threats.length === 0 ? (
        <PanelMessage title="No scores for this range" detail="Widen the date range or clear a filter." />
      ) : (
        <ol className="@container flex min-h-0 flex-1 flex-col overflow-y-auto px-2 pb-3">
          {threats.map((entry) => (
            <ThreatRow
              key={entry.country_code}
              entry={entry}
              delta={deltasQuery.data?.data[entry.country_code]}
              unusual={unusualCodes.has(entry.country_code)}
              selected={selectedCountry === entry.country_code}
              onClick={() => openDossier(entry.country_code)}
            />
          ))}
        </ol>
      )}
    </Panel>
  );
};
