/** Countries ranked by threat score. Selecting a row opens that country's dossier. */
import { useState } from 'react';
import type { ReactNode } from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';

import { useDeltas, useThreats } from '../../hooks/useThreats';
import { useUnusualActivity } from '../../hooks/useUnusualActivity';
import { useStore } from '../../store/useStore';
import { formatPercent, formatSigned } from '../../lib/format';
import { GLOSSARY } from '../../lib/glossary';
import { threatSeverity } from '../../lib/severity';
import type { ThreatCountryEntry } from '../../types';
import { CountryName } from '../ui/CountryName';
import { InfoTip } from '../ui/InfoTip';
import { Panel, PanelMessage, SkeletonRows } from '../ui/Panel';
import { UnusualTag } from '../ui/UnusualTag';

const PREVIEW = 5;

const Change = ({ value }: { value: number | undefined }) => {
  if (value == null) return <span className="text-ink-3">–</span>;
  if (value === 0) return <span className="text-ink-3">0</span>;
  const Arrow = value > 0 ? ArrowUp : ArrowDown;
  return (
    <span
      className={value > 0 ? 'font-semibold text-ink' : 'text-ink-3'}
      title={`${value > 0 ? 'Up' : 'Down'} ${Math.abs(value)} since the week before`}
    >
      <Arrow size={11} strokeWidth={2.5} className="mr-px inline-block align-[-1px]" />
      {Math.abs(value)}
    </span>
  );
};

const ThreatRow = ({
  entry,
  change,
  unusual,
  selected,
  onClick,
}: {
  entry: ThreatCountryEntry;
  change?: number;
  unusual: boolean;
  selected: boolean;
  onClick: () => void;
}) => {
  const severity = threatSeverity(entry.score);
  return (
    <li className="flex min-h-17 flex-1">
      <button
        type="button"
        onClick={onClick}
        aria-pressed={selected}
        className="row flex w-full flex-col justify-center px-3 py-1.5 text-left"
      >
        <span className="flex w-full items-baseline gap-2">
          <span className="flex min-w-0 text-ui font-medium text-ink">
            <CountryName display={entry.country_display} code={entry.country_code} />
          </span>
          {unusual && <UnusualTag />}
          <span className="ml-auto grid shrink-0 grid-cols-[1.75rem_4.25rem_1.75rem] items-baseline text-right text-xs tabular-nums">
            <Change value={change} />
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
        <span className="mt-1.5 flex gap-x-3 text-xs whitespace-nowrap text-ink-3 tabular-nums">
          <span>{formatPercent(entry.conflict_ratio, 0)} conflict</span>
          {entry.avg_goldstein != null && <span>Goldstein {formatSigned(entry.avg_goldstein)}</span>}
          <span>{entry.total_events.toLocaleString()} events</span>
        </span>
      </button>
    </li>
  );
};

export const TopThreatCard = ({
  className,
  actions,
  fullHeight = false,
}: {
  className?: string;
  actions?: ReactNode;
  /** Lists every scored country, for use as a docked column. */
  fullHeight?: boolean;
}) => {
  const { setSelectedEvent, setSelectedCountry, selectedCountry } = useStore();
  const { threats, isError } = useThreats();
  const deltas = useDeltas();
  const { codes: unusualCodes } = useUnusualActivity();
  const [showAll, setExpanded] = useState(false);
  const expanded = fullHeight || showAll;

  const openDossier = (code: string) => {
    setSelectedEvent(null); // must precede setSelectedCountry
    setSelectedCountry(code);
  };

  return (
    <Panel
      title="Highest threat"
      note="7-day change"
      info={<InfoTip label="threat score">{GLOSSARY.threat}</InfoTip>}
      className={className}
      actions={actions}
    >
      {isError ? (
        <PanelMessage title="Threat scores didn’t load" detail="They will retry within two minutes." />
      ) : !threats ? (
        <SkeletonRows rows={PREVIEW} className="h-13" />
      ) : threats.length === 0 ? (
        <PanelMessage title="No scores for this range" detail="Widen the date range or clear a filter." />
      ) : (
        <>
          <ol className="@container flex min-h-0 flex-1 flex-col overflow-y-auto px-2 pb-1">
            {(expanded ? threats : threats.slice(0, PREVIEW)).map((entry) => (
              <ThreatRow
                key={entry.country_code}
                entry={entry}
                change={deltas?.[entry.country_code]?.score_delta}
                unusual={unusualCodes.has(entry.country_code)}
                selected={selectedCountry === entry.country_code}
                onClick={() => openDossier(entry.country_code)}
              />
            ))}
          </ol>
          {!fullHeight && threats.length > PREVIEW && (
            <div className="border-t border-line px-2 py-1.5">
              <button
                type="button"
                onClick={() => setExpanded((value) => !value)}
                className="row w-full px-3 py-1.5 text-left text-ui font-medium text-ink-2 hover:text-ink"
              >
                {expanded ? `Show top ${PREVIEW}` : `Show all ${threats.length}`}
              </button>
            </div>
          )}
        </>
      )}
    </Panel>
  );
};
