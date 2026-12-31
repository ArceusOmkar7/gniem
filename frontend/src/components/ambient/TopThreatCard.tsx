/** Countries ranked by threat score. Selecting a row opens that country's dossier. */
import { Fragment, useState } from 'react';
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
import { ShowMore } from '../ui/ShowMore';
import { UnusualTag } from '../ui/UnusualTag';

const PREVIEW = 5;

const Change = ({ value }: { value: number | undefined }) => {
  if (value == null) {
    return (
      <span className="text-ink-3" title="No comparison: only the 20 busiest countries are compared week to week">
        n/a
      </span>
    );
  }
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
  compact,
  onClick,
}: {
  entry: ThreatCountryEntry;
  change?: number;
  unusual: boolean;
  selected: boolean;
  /** Under a severity heading the level need not be repeated per row. */
  compact: boolean;
  onClick: () => void;
}) => {
  const severity = threatSeverity(entry.score);
  return (
    <li className={`flex flex-1 ${compact ? 'min-h-13' : 'min-h-17'}`}>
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
          <span className={`ml-auto grid shrink-0 items-baseline ${
              compact ? 'grid-cols-[1.75rem_2rem]' : 'grid-cols-[1.5rem_4rem_1.75rem]'
            } text-right text-xs tabular-nums`}>
            <Change value={change} />
            {!compact && <span className={`font-medium ${severity.text}`}>{severity.label}</span>}
            <span className="text-sm font-semibold text-ink">{entry.score}</span>
          </span>
        </span>
        <span className="mt-1.5 block h-1 w-full rounded-full bg-raised">
          <span
            className={`block h-full rounded-full ${severity.bg}`}
            style={{ width: `${Math.min(100, Math.max(0, entry.score))}%` }}
          />
        </span>
        {!compact && <span className="mt-1.5 grid w-full grid-cols-[5.75rem_6.5rem_1fr] text-xs whitespace-nowrap text-ink-3 tabular-nums">
          <span>
            <b className="font-medium text-ink-2">{formatPercent(entry.conflict_ratio, 0)}</b> conflict
          </span>
          <span>
            Goldstein{' '}
            <b className="font-medium text-ink-2">
              {entry.avg_goldstein != null ? formatSigned(entry.avg_goldstein) : '–'}
            </b>
          </span>
          <span className="text-right">
            <b className="font-medium text-ink-2">{entry.total_events.toLocaleString()}</b> events
          </span>
        </span>}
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
  const [expanded, setExpanded] = useState(false);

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
            {(fullHeight || expanded ? threats : threats.slice(0, PREVIEW)).map((entry, index, list) => {
              const level = threatSeverity(entry.score);
              const startsGroup = fullHeight && (index === 0 || threatSeverity(list[index - 1].score) !== level);
              return (
                <Fragment key={entry.country_code}>
                  {startsGroup && (
                    <li className={`px-3 pt-3 pb-1 text-xs font-semibold ${level.text}`}>{level.label}</li>
                  )}
                  <ThreatRow
                    entry={entry}
                    change={deltas?.[entry.country_code]?.score_delta}
                    unusual={unusualCodes.has(entry.country_code)}
                    selected={selectedCountry === entry.country_code}
                    compact={fullHeight}
                    onClick={() => openDossier(entry.country_code)}
                  />
                </Fragment>
              );
            })}
          </ol>
          {!fullHeight && threats.length > PREVIEW && (
            <ShowMore open={expanded} onClick={() => setExpanded((value) => !value)}>
              {expanded ? `Show top ${PREVIEW}` : `Show all ${threats.length}`}
            </ShowMore>
          )}
        </>
      )}
    </Panel>
  );
};
