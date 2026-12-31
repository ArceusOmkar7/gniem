/** Countries behaving unlike themselves in the last 24 hours. */
import { useState } from 'react';

import { useStore } from '../../store/useStore';
import { useUnusualActivity, type UnusualCountry } from '../../hooks/useUnusualActivity';
import { InfoTip } from '../ui/InfoTip';
import { GLOSSARY } from '../../lib/glossary';
import { CountryName } from '../ui/CountryName';
import { Panel, PanelMessage, SkeletonRows } from '../ui/Panel';

/** Rows shown before expanding. Expanding scrolls in place, so the layout holds still. */
const PREVIEW = 5;

const describe = ({ spike, reason }: UnusualCountry) =>
  spike
    ? `${spike.events.toLocaleString()} events, ${spike.baseline.toLocaleString()} on a typical day`
    : reason ?? 'Pattern differs from the last 90 days';

export const SpikeAlertsCard = ({ className }: { className?: string }) => {
  const { setSelectedEvent, setSelectedCountry, selectedCountry } = useStore();
  const { countries, isLoading, isError } = useUnusualActivity();
  const [expanded, setExpanded] = useState(false);

  const openDossier = (code: string) => {
    setSelectedEvent(null); // must precede setSelectedCountry
    setSelectedCountry(code);
  };

  const visible = expanded ? countries : countries.slice(0, PREVIEW);

  return (
    <Panel title="Unusual activity"
      note={countries.length > 0 ? 'last 24 hours' : undefined}
      info={<InfoTip label="unusual activity">{GLOSSARY.unusual}</InfoTip>}
      className={className}>
      {isLoading ? (
        <SkeletonRows rows={PREVIEW} className="h-11" />
      ) : isError ? (
        <PanelMessage title="Alerts didn’t load" detail="They will retry in a few minutes." />
      ) : countries.length === 0 ? (
        <PanelMessage title="Nothing unusual" detail="Every country is within its normal range for the last 24 hours." />
      ) : (
        <>
          <ul className="h-73 flex-auto overflow-y-auto px-2 pb-3">
            {visible.map((country) => (
              <li key={country.code}>
                <button
                  type="button"
                  onClick={() => openDossier(country.code)}
                  aria-pressed={selectedCountry === country.code}
                  className="row flex h-14 w-full flex-col justify-center px-3 text-left"
                  title={country.reason ?? undefined}
                >
                  <span className="flex w-full items-baseline justify-between gap-3">
                    <span className="flex min-w-0 text-ui font-medium text-ink">
                      <CountryName display={country.display} code={country.code} />
                    </span>
                    {country.spike ? (
                      <span className={"shrink-0 text-ui text-ink-2 tabular-nums"}>
                        <span className="font-semibold text-ink">{country.spike.ratio.toFixed(1)}×</span> usual
                      </span>
                    ) : (
                      <span className="shrink-0 text-ui text-ink-2">Pattern change</span>
                    )}
                  </span>
                  <span className="mt-0.5 w-full truncate text-xs text-ink-3 tabular-nums">{describe(country)}</span>
                </button>
              </li>
            ))}
          </ul>
          {countries.length > PREVIEW && (
            <div className="border-t border-line px-2 py-1.5">
              <button
                type="button"
                onClick={() => setExpanded((value) => !value)}
                className="row w-full px-3 py-1.5 text-left text-ui font-medium text-ink-2 hover:text-ink"
              >
                {expanded ? `Show top ${PREVIEW}` : `Show all ${countries.length}`}
              </button>
            </div>
          )}
        </>
      )}
    </Panel>
  );
};
