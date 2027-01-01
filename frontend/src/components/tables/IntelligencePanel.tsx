import { useCallback, useEffect, useRef } from 'react';
import { ArrowLeft, ArrowUpRight, ChevronDown, ChevronUp } from 'lucide-react';

import { useStore } from '../../store/useStore';
import { useCountries } from '../../hooks/useCountries';
import { useThreats } from '../../hooks/useThreats';
import { eventLabel } from '../../lib/gdelt-lookups';
import { formatDate, formatRange, headlineFromUrl, hostname } from '../../lib/format';
import { CountryName } from '../ui/CountryName';
import { EventDetail } from './EventDetail';
import { RegionalDossier } from './RegionalDossier';

/**
 * The selected country or event. On wide screens it takes the place of the
 * country table, so nothing else on the page moves; on phones it covers the page.
 */
export const IntelligencePanel = () => {
  const { selectedEvent, setSelectedEvent, selectedCountry, setSelectedCountry, scope, dateRange, eventQueue } = useStore();
  const { nameOf } = useCountries();
  const { threats } = useThreats();
  const scrollRef = useRef<HTMLDivElement>(null);
  const backRef = useRef<HTMLButtonElement>(null);

  const open = !!selectedEvent || !!selectedCountry;
  /** An event opened from a country's list goes back to that country. */
  const parent = selectedEvent ? scope : null;

  const openCountry = useCallback(
    (code: string) => {
      setSelectedEvent(null); // must precede setSelectedCountry
      setSelectedCountry(code);
    },
    [setSelectedEvent, setSelectedCountry]
  );
  const back = useCallback(() => {
    if (parent) openCountry(parent);
    else setSelectedEvent(null);
  }, [parent, openCountry, setSelectedEvent]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [selectedEvent, selectedCountry]);

  useEffect(() => {
    if (!open) return;
    backRef.current?.focus({ preventScroll: true });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented) back();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, back]);

  if (!open) return null;

  const position = selectedEvent
    ? eventQueue.findIndex((event) => event.global_event_id === selectedEvent.global_event_id)
    : (threats ?? []).findIndex((entry) => entry.country_code === selectedCountry);
  const count = selectedEvent ? eventQueue.length : threats?.length ?? 0;
  const step = (by: number) => {
    if (selectedEvent) setSelectedEvent(eventQueue[position + by]);
    else if (threats) openCountry(threats[position + by].country_code);
  };
  const noun = selectedEvent ? 'event' : 'country';
  const eventCountry = selectedEvent?.action_geo_country_code;

  return (
    <aside
      aria-label={selectedEvent ? 'Event details' : 'Country dossier'}
      className="absolute inset-0 z-30 flex flex-col bg-panel max-lg:animate-drawer lg:static lg:min-h-0 lg:flex-1"
    >
      <div className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-line pr-3 pl-3">
        <button
          ref={backRef}
          type="button"
          onClick={back}
          title="Back (Esc)"
          className="flex h-8 min-w-0 items-center gap-1.5 rounded-control px-2 text-ui font-medium text-ink-2 hover:text-ink pointer-coarse:h-11"
        >
          <ArrowLeft size={15} className="shrink-0" />
          {parent ? <CountryName display={nameOf(parent)} code={parent} /> : selectedEvent ? 'Close event' : 'All countries'}
        </button>
        {position >= 0 && (
          <div className="flex items-center text-xs whitespace-nowrap text-ink-3 tabular-nums">
            <span className="mr-1">
              {selectedEvent && 'Event '}
              {position + 1} of {count}
              {!selectedEvent && ' by threat'}
            </span>
            <button type="button" onClick={() => step(-1)} disabled={position === 0} className="icon-button disabled:opacity-35" aria-label={`Previous ${noun}`}>
              <ChevronUp size={16} />
            </button>
            <button type="button" onClick={() => step(1)} disabled={position === count - 1} className="icon-button disabled:opacity-35" aria-label={`Next ${noun}`}>
              <ChevronDown size={16} />
            </button>
          </div>
        )}
      </div>

      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto">
        <header className="px-4 sm:px-5 pt-4 pb-1">
          {selectedEvent ? (
            <>
              <h2 className="font-serif text-xl leading-7 font-semibold text-balance text-ink">
                {headlineFromUrl(selectedEvent.source_url) ?? eventLabel(selectedEvent)}
              </h2>
              <p className="mt-1.5 flex flex-wrap items-baseline gap-x-1 text-ui text-ink-3">
                {eventLabel(selectedEvent)}
                {eventCountry && (
                  <>
                    <span>in</span>
                    <button
                      type="button"
                      onClick={() => openCountry(eventCountry)}
                      className="font-medium text-ink-2 underline decoration-line-strong underline-offset-3 hover:text-ink hover:decoration-accent"
                    >
                      <CountryName display={nameOf(eventCountry)} code={eventCountry} />
                    </button>
                  </>
                )}
                <span className="tabular-nums">on {formatDate(selectedEvent.sql_date)}</span>
              </p>
            </>
          ) : (
            <>
              <h2 className="flex font-serif text-2xl leading-8 font-semibold text-ink">
                <CountryName display={nameOf(selectedCountry)} code={selectedCountry} />
              </h2>
              <p className="mt-0.5 text-ui text-ink-3 tabular-nums">{formatRange(dateRange[0], dateRange[1])}</p>
            </>
          )}
        </header>
        {selectedEvent ? (
          <EventDetail key={selectedEvent.global_event_id} event={selectedEvent} />
        ) : (
          <RegionalDossier key={selectedCountry} countryCode={selectedCountry!} />
        )}
      </div>

      {selectedEvent?.source_url && (
        <footer className="border-t border-line px-4 sm:px-5 py-3">
          <a
            href={selectedEvent.source_url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex h-9 w-full items-center justify-center gap-2 rounded-control bg-accent px-4 text-ui font-semibold text-accent-ink transition-opacity duration-150 hover:opacity-90 pointer-coarse:h-11"
          >
            <span className="truncate">Read the article on {hostname(selectedEvent.source_url)}</span>
            <ArrowUpRight size={15} className="shrink-0" />
          </a>
        </footer>
      )}
    </aside>
  );
};
