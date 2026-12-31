import { useEffect, useRef } from 'react';
import { ArrowLeft, ArrowUpRight, X } from 'lucide-react';

import { useStore } from '../../store/useStore';
import { useCountries } from '../../hooks/useCountries';
import { CAMEO_ROOT_LABELS } from '../../lib/gdelt-lookups';
import { formatDate, formatRange, hostname } from '../../lib/format';
import { CountryName } from '../ui/CountryName';
import { EventDetail } from './EventDetail';
import { RegionalDossier } from './RegionalDossier';

/**
 * Side panel for the selected country or event. It takes its own column on wide
 * screens so the dashboard and map stay visible, and covers the page on phones.
 */
export const IntelligencePanel = () => {
  const { selectedEvent, setSelectedEvent, selectedCountry, setSelectedCountry, dateRange } = useStore();
  const { nameOf } = useCountries();
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [selectedEvent, selectedCountry]);

  const open = !!selectedEvent || !!selectedCountry;
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented) setSelectedEvent(null);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, setSelectedEvent]);

  if (!open) return null;

  const eventCountry = selectedEvent?.action_geo_country_code;
  const backToCountry = () => {
    if (!eventCountry) return;
    setSelectedEvent(null); // must precede setSelectedCountry
    setSelectedCountry(eventCountry);
  };

  return (
    <aside
      aria-label={selectedEvent ? 'Event details' : 'Country dossier'}
      className="absolute inset-0 z-30 flex animate-drawer flex-col border-l border-line bg-panel lg:static lg:w-[26rem] lg:shrink-0 2xl:w-[28rem]"
    >
      <header className="flex items-start gap-3 border-b border-line px-6 pt-5 pb-4">
        <div className="min-w-0 flex-1">
          {selectedEvent ? (
            <>
              {eventCountry && (
                <button
                  type="button"
                  onClick={backToCountry}
                  className="mb-1.5 -ml-0.5 flex max-w-full items-center gap-1.5 text-ui text-ink-2 hover:text-ink"
                >
                  <ArrowLeft size={14} className="shrink-0" />
                  <CountryName display={nameOf(eventCountry)} />
                </button>
              )}
              <h2 className="text-lg leading-6 font-semibold tracking-[-0.01em] text-balance text-ink">
                {(selectedEvent.event_root_code && CAMEO_ROOT_LABELS[selectedEvent.event_root_code]) || 'Event'}
              </h2>
              <p className="mt-1 text-ui text-ink-3">
                {formatDate(selectedEvent.sql_date)}
                <span className="mx-2">/</span>
                <span className="font-mono text-xs">{selectedEvent.global_event_id}</span>
              </p>
            </>
          ) : (
            <>
              <h2 className="flex text-lg leading-6 font-semibold tracking-[-0.01em] text-ink">
                <CountryName display={nameOf(selectedCountry)} code={selectedCountry} />
              </h2>
              <p className="mt-1 text-ui text-ink-3">{formatRange(dateRange[0], dateRange[1])}</p>
            </>
          )}
        </div>
        <button
          type="button"
          onClick={() => setSelectedEvent(null)}
          className="icon-button -mt-1 -mr-2"
          aria-label="Close panel"
          title="Close (Esc)"
        >
          <X size={18} />
        </button>
      </header>

      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto">
        {selectedEvent ? (
          <EventDetail key={selectedEvent.global_event_id} event={selectedEvent} />
        ) : (
          <RegionalDossier key={selectedCountry} countryCode={selectedCountry!} />
        )}
      </div>

      {selectedEvent?.source_url && (
        <footer className="border-t border-line px-6 py-3">
          <a
            href={selectedEvent.source_url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between gap-3 text-ui text-ink-2 hover:text-ink"
          >
            <span className="truncate">Read the article on {hostname(selectedEvent.source_url)}</span>
            <ArrowUpRight size={16} className="shrink-0" />
          </a>
        </footer>
      )}
    </aside>
  );
};
