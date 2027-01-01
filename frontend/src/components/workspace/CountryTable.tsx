/** Every scored country in one sortable table: what is worst, and what just changed. */
import { useMemo, useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { ArrowDown, ArrowUp, X } from 'lucide-react';

import { useDateWindow } from '../../hooks/useDateWindow';
import { useDeltas, useThreats } from '../../hooks/useThreats';
import { useUnusualActivity, type UnusualCountry } from '../../hooks/useUnusualActivity';
import { useStore } from '../../store/useStore';
import { formatPercent } from '../../lib/format';
import { GLOSSARY } from '../../lib/glossary';
import { CountryName } from '../ui/CountryName';
import { InfoTip } from '../ui/InfoTip';
import { PanelMessage, SkeletonRows } from '../ui/Panel';
import { ScoreCell } from '../ui/ScoreCell';
import { ShowMore } from '../ui/ShowMore';
import { UnusualMark } from '../ui/UnusualTag';

type Row = {
  code: string;
  display?: string;
  score?: number;
  change?: number;
  conflict?: number;
  events?: number;
  unusual?: UnusualCountry;
};
type Sort = { key: SortKey; descending: boolean };
type SortKey = 'country' | 'score' | 'change' | 'conflict' | 'events' | 'usual';

const ROW = 'grid items-center gap-x-2.5 px-4 sm:px-5';
const GRID =
  'grid-cols-[minmax(0,1fr)_2.25rem_2.375rem_2.875rem_4.75rem] xl:grid-cols-[minmax(0,1fr)_2.25rem_2.375rem_3rem_2.875rem_4.75rem]';
/** Past ranges have no weekly change or unusual activity to show. */
const PAST_GRID = 'grid-cols-[minmax(0,1fr)_3rem_4rem] xl:grid-cols-[minmax(0,1fr)_3rem_4.5rem_4.5rem]';
const PHONE_ROWS = 10;

const COLUMNS: { key: SortKey; label: string; name: string }[] = [
  { key: 'country', label: 'Country', name: 'country' },
  { key: 'score', label: 'Threat', name: 'threat score' },
  { key: 'change', label: '7-day', name: 'change in 7 days (20 busiest countries)' },
  { key: 'conflict', label: 'Conflict', name: 'conflict share' },
  { key: 'events', label: 'Events', name: 'events' },
  { key: 'usual', label: 'Unusual', name: 'unusual activity' },
];

const valueOf = (row: Row, key: Exclude<SortKey, 'country'>) =>
  key === 'usual' ? row.unusual?.spike?.ratio ?? (row.unusual ? 0 : undefined) : row[key];

const describe = ({ spike, reason }: UnusualCountry) =>
  spike
    ? `${spike.events.toLocaleString()} events in 24 hours, ${spike.baseline.toLocaleString()} on a typical day`
    : reason ?? 'Pattern differs from the last 90 days';

/** One word for what the nightly model noticed when it wasn't volume. */
const cause = ({ reason }: UnusualCountry) =>
  /tone/i.test(reason ?? '') ? 'Tone' : /mention/i.test(reason ?? '') ? 'Mentions' : 'Pattern';

const Change = ({ value }: { value: number | undefined }) => {
  if (value == null)
    return (
      <span className="text-ink-3" title="Not compared: weekly change covers the 20 busiest countries">
        –
      </span>
    );
  if (value === 0) return <span className="text-ink-3">0</span>;
  const Arrow = value > 0 ? ArrowUp : ArrowDown;
  return (
    <span className={value > 0 ? 'font-semibold text-ink' : 'text-ink-2'}>
      <Arrow size={11} strokeWidth={2.5} className="mr-px inline-block align-[-1px]" />
      {Math.abs(value)}
    </span>
  );
};

/** Arrow keys walk the rows, so the list can be read without the mouse. */
const onRowKey = (event: KeyboardEvent<HTMLButtonElement>) => {
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
  event.preventDefault();
  const item = event.currentTarget.closest('li');
  const next = event.key === 'ArrowDown' ? item?.nextElementSibling : item?.previousElementSibling;
  next?.querySelector('button')?.focus();
};

export const CountryTable = ({ className = '' }: { className?: string }) => {
  const { setSelectedEvent, setSelectedCountry, setHoveredCountry, selectedCountry, onlyUnusual: filterUnusual, setOnlyUnusual } = useStore();
  const { isCurrent } = useDateWindow();
  const onlyUnusual = filterUnusual && isCurrent;
  const { threats, isError } = useThreats();
  const deltas = useDeltas();
  const { countries: unusual } = useUnusualActivity();
  const [chosen, setChosen] = useState<Record<'all' | 'unusual', Sort>>({
    all: { key: 'score', descending: true },
    // That filter asks what stands out, so the answer comes first.
    unusual: { key: 'usual', descending: true },
  });
  const view = onlyUnusual ? 'unusual' : 'all';
  const sort = chosen[view];
  const setSort = (next: Sort) => setChosen((current) => ({ ...current, [view]: next }));
  const [expanded, setExpanded] = useState(false);

  const rows = useMemo<Row[] | null>(() => {
    if (!threats) return null;
    const flagged = new Map(unusual.map((entry) => [entry.code, entry]));
    const scored: Row[] = threats.map((entry) => ({
      code: entry.country_code,
      display: entry.country_display,
      score: entry.score,
      change: deltas?.[entry.country_code]?.score_delta,
      conflict: entry.conflict_ratio,
      events: entry.total_events,
      unusual: flagged.get(entry.country_code),
    }));
    const known = new Set(scored.map((row) => row.code));
    const unscored = unusual
      .filter((entry) => !known.has(entry.code))
      .map((entry): Row => ({ code: entry.code, display: entry.display, unusual: entry }));
    return [...scored, ...unscored];
  }, [threats, deltas, unusual]);

  const sorted = useMemo(() => {
    const list = (rows ?? []).filter((row) => !onlyUnusual || row.unusual);
    const direction = sort.descending ? -1 : 1;
    const { key } = sort;
    if (key === 'country')
      return list.sort((a, b) => -direction * (a.display ?? a.code).localeCompare(b.display ?? b.code));
    // Rows without a value stay at the bottom, whichever way the column is sorted.
    return list.sort((a, b) => {
      const x = valueOf(a, key);
      const y = valueOf(b, key);
      if (x == null || y == null) return x == null && y == null ? 0 : x == null ? 1 : -1;
      return direction * (x - y) || (b.score ?? 0) - (a.score ?? 0);
    });
  }, [rows, onlyUnusual, sort]);

  const open = (code: string) => {
    setSelectedEvent(null); // must precede setSelectedCountry
    setSelectedCountry(code);
  };
  const grid = isCurrent ? GRID : PAST_GRID;
  const columns = isCurrent ? COLUMNS : COLUMNS.filter(({ key }) => key !== 'change' && key !== 'usual');
  const unusualCount = rows?.filter((row) => row.unusual).length ?? 0;
  const number = (content: ReactNode, className = '') => (
    <span className={`text-right tabular-nums ${className}`}>{content}</span>
  );

  return (
    <section aria-label="Countries" className={`flex min-h-0 flex-col bg-panel ${className}`}>
      <header className="flex h-12 shrink-0 items-center gap-2 px-4 sm:px-5">
        <h2 className="text-base font-semibold tracking-[-0.005em] text-ink">Countries</h2>
        <InfoTip label="threat score">{GLOSSARY.threat}</InfoTip>
        {isCurrent && unusualCount > 0 && (
          <button
            type="button"
            aria-pressed={onlyUnusual}
            onClick={() => {
              setOnlyUnusual(!onlyUnusual);
            }}
            title={GLOSSARY.unusual}
            className="control ml-auto h-7 gap-1.5 px-2.5 text-xs aria-pressed:border-transparent aria-pressed:bg-selected aria-pressed:text-selected-ink aria-pressed:[&_svg]:text-selected-ink"
          >
            <UnusualMark className="size-3.5" />
            {unusualCount} unusual today
            {onlyUnusual && <X size={13} className="-mr-0.5" />}
          </button>
        )}
      </header>

      {isError ? (
        <PanelMessage title="Threat scores didn’t load" detail="They will retry within two minutes." />
      ) : !rows ? (
        <SkeletonRows rows={12} className="h-6" />
      ) : rows.length === 0 ? (
        <PanelMessage title="No scores for this range" detail="Widen the date range or clear a filter." />
      ) : (
        <>
          <div className={`${ROW} ${grid} h-7 shrink-0 border-b border-line text-xs text-ink-3`}>
            {columns.map(({ key, label, name }) => {
              const active = sort.key === key;
              const Arrow = sort.descending ? ArrowDown : ArrowUp;
              return (
                <button
                  key={key}
                  type="button"
                  aria-label={`Sort by ${name}${active ? (sort.descending ? ', highest first' : ', lowest first') : ''}`}
                  onClick={() => setSort({ key, descending: active ? !sort.descending : true })}
                  className={`flex h-full items-center gap-0.5 whitespace-nowrap hover:text-ink ${key === 'country' ? '' : key === 'usual' ? 'pl-1' : 'justify-end'} ${key === 'conflict' ? 'max-xl:hidden' : ''} ${
                    active ? 'font-semibold text-ink' : ''
                  }`}
                >
                  {active && <Arrow size={12} className="shrink-0" />}
                  {label}
                </button>
              );
            })}
          </div>
          <ul className="min-h-0 flex-1 py-1 lg:overflow-y-auto" onMouseLeave={() => setHoveredCountry(null)}>
            {sorted.map((row, index) => (
              <li key={row.code} className={!expanded && index >= PHONE_ROWS ? 'max-lg:hidden' : ''}>
                <button
                  type="button"
                  onClick={() => open(row.code)}
                  onKeyDown={onRowKey}
                  onMouseEnter={() => setHoveredCountry(row.code)}
                  aria-current={selectedCountry === row.code || undefined}
                  className={`${ROW} ${grid} w-full text-left text-ui transition-colors duration-100 hover:bg-hover focus-visible:-outline-offset-2 aria-[current]:bg-accent-soft pointer-coarse:min-h-11 ${
                    onlyUnusual ? 'h-13 content-center gap-y-0.5' : 'h-8'
                  }`}
                >
                  <CountryName className="font-medium text-ink" display={row.display} code={row.code} />
                  <ScoreCell score={row.score} />
                  {isCurrent && number(<Change value={row.change} />)}
                  {number(row.conflict != null ? formatPercent(row.conflict, 0) : '–', 'text-ink-2 max-xl:hidden')}
                  {number(row.events?.toLocaleString() ?? '–', 'text-ink-2')}
                  {isCurrent && (
                    <span
                      className="flex items-center gap-1 pl-1 text-ink tabular-nums"
                      title={row.unusual && describe(row.unusual)}
                    >
                      {row.unusual && (
                        <>
                          <UnusualMark className="size-3" />
                          {row.unusual.spike ? (
                            <span className="font-semibold">{row.unusual.spike.ratio.toFixed(1)}×</span>
                          ) : (
                            <span className="text-xs font-medium">{cause(row.unusual)}</span>
                          )}
                        </>
                      )}
                    </span>
                  )}
                  {onlyUnusual && row.unusual && (
                    <span className="col-span-full truncate text-xs text-ink-3 tabular-nums">{describe(row.unusual)}</span>
                  )}
                </button>
              </li>
            ))}
          </ul>
          {sorted.length > PHONE_ROWS && (
            <ShowMore className="lg:hidden" open={expanded} onClick={() => setExpanded((value) => !value)}>
              {expanded ? `Show top ${PHONE_ROWS}` : `Show all ${sorted.length}`}
            </ShowMore>
          )}
        </>
      )}
    </section>
  );
};
