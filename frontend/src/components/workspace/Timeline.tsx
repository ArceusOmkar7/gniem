/**
 * Every day of recent data, always in view. Dragging picks the range that the
 * whole workspace shows, so a spike can be opened from the chart that reveals it.
 */
import { useMemo, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';

import { useIsPhone } from '../../hooks/useIsPhone';
import { useDailyTrend } from '../../hooks/useDailyTrend';
import { DATE_PRESETS, useDateWindow } from '../../hooks/useDateWindow';
import { formatCompact, formatDate, formatDay, formatPercent, formatRange } from '../../lib/format';

type Drag = { mode: 'new' | 'move' | 'start' | 'end'; from: number; range: [number, number]; moved: boolean };

const LABEL_EVERY = 14;
const PHONE_DAYS = 30;

export const Timeline = ({ themeCategory, className = '' }: { themeCategory: string | null; className?: string }) => {
  const { available, last, start, end, select, applyPreset, isPreset, dayAt } = useDateWindow();
  const { data, isError } = useDailyTrend(themeCategory, available ? [dayAt(0), dayAt(last)] : null);
  const trackRef = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const [draft, setDraft] = useState<[number, number] | null>(null);
  const [hovered, setHovered] = useState<number | null>(null);

  const [from, to] = draft ?? [start, end];
  // A phone has room for a month of bars that can still be grabbed.
  const first = useIsPhone() && start > last - PHONE_DAYS ? Math.max(0, last - PHONE_DAYS + 1) : 0;
  const count = last - first + 1;

  const days = useMemo(() => {
    const byDay = new Map((data?.data ?? []).map((day) => [day.date, day]));
    return Array.from({ length: last + 1 }, (_, i) => byDay.get(dayAt(i)) ?? { date: dayAt(i), total: 0, conflict: 0 });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- dayAt only changes with the window
  }, [data, last, available]);
  const peak = Math.max(1, ...days.map((day) => day.total));

  const summary = useMemo(() => {
    const picked = hovered != null && !draft ? [days[hovered]] : days.slice(from, to + 1);
    const total = picked.reduce((sum, day) => sum + (day?.total ?? 0), 0);
    const conflict = picked.reduce((sum, day) => sum + (day?.conflict ?? 0), 0);
    return { total, conflict };
  }, [days, from, to, hovered, draft]);

  const indexAt = (event: PointerEvent) => {
    const box = trackRef.current!.getBoundingClientRect();
    return Math.max(first, Math.min(last, first + Math.floor(((event.clientX - box.left) / box.width) * count)));
  };

  const onPointerDown = (event: PointerEvent) => {
    if (!available || event.button !== 0) return;
    const index = indexAt(event);
    const handle = (event.target as HTMLElement).dataset.handle as 'start' | 'end' | undefined;
    const inside = index >= start && index <= end && end - start < last;
    drag.current = { mode: handle ?? (inside ? 'move' : 'new'), from: index, range: [start, end], moved: false };
    trackRef.current?.setPointerCapture(event.pointerId);
  };

  const onPointerMove = (event: PointerEvent) => {
    const index = indexAt(event);
    setHovered(index);
    const current = drag.current;
    if (!current || (index === current.from && !current.moved)) return;
    current.moved = true;
    const [a, b] = current.range;
    if (current.mode === 'new') setDraft([Math.min(current.from, index), Math.max(current.from, index)]);
    else if (current.mode === 'start') setDraft([Math.min(index, b), b]);
    else if (current.mode === 'end') setDraft([a, Math.max(index, a)]);
    else {
      const shift = Math.max(-a, Math.min(last - b, index - current.from));
      setDraft([a + shift, b + shift]);
    }
  };

  const onPointerUp = () => {
    const current = drag.current;
    drag.current = null;
    if (!current) return;
    if (draft) select(draft[0], draft[1]);
    else if (current.mode === 'new' || current.mode === 'move') select(current.from, current.from);
    setDraft(null);
  };

  const onHandleKey = (edge: 'start' | 'end') => (event: KeyboardEvent) => {
    const step = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
    if (!step) return;
    event.preventDefault();
    if (edge === 'start') select(Math.min(end, start + step), end);
    else select(start, Math.max(start, end + step));
  };

  const span = to - from + 1;
  const onlyConflict = summary.total > 0 && summary.conflict === summary.total;
  const conflictShare = summary.total ? summary.conflict / summary.total : 0;
  const showsDay = hovered != null && !draft;

  return (
    <section aria-label="Timeline" className={`bg-panel px-4 pt-2 pb-2 sm:px-5 ${className}`}>
      <div className="flex min-h-7 items-center justify-between gap-x-4 max-sm:flex-wrap">
        <p className="truncate text-xs leading-7 text-ink-3 tabular-nums">
          <span className={`mr-3 font-semibold text-ink ${showsDay ? '' : 'max-sm:hidden'}`}>
            {available ? (showsDay ? formatDate(dayAt(hovered)) : formatRange(dayAt(from), dayAt(to))) : 'Timeline'}
          </span>
          {data && (
            <>
              <span>
                <b className="font-medium text-ink-2">{summary.total.toLocaleString()}</b> {onlyConflict ? 'conflict events' : 'events'}
              </span>
              {!onlyConflict &&
                [
                  { label: 'conflict', color: 'bg-conflict-fill', share: conflictShare },
                  { label: 'other', color: 'bg-accent', share: 1 - conflictShare },
                ].map((part) => (
                  <span key={part.label} className="ml-3">
                    <span className={`mr-1.5 inline-block size-2 rounded-[2px] ${part.color}`} />
                    <b className="font-medium text-ink-2">{summary.total ? formatPercent(part.share, 0) : '–'}</b> {part.label}
                  </span>
                ))}
            </>
          )}
        </p>
        <div role="group" aria-label="Quick ranges" className="mb-1 flex shrink-0 gap-0.5 rounded-control bg-well p-0.5 ring-1 ring-edge ring-inset max-sm:w-full">
          {DATE_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              disabled={!available}
              aria-pressed={!!available && !draft && isPreset(preset.days)}
              onClick={() => applyPreset(preset.days)}
              className="h-6 flex-1 rounded-[5px] px-2 text-xs font-medium whitespace-nowrap text-ink-3 transition-colors duration-150 hover:text-ink aria-pressed:bg-selected aria-pressed:text-selected-ink pointer-coarse:h-10"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {isError ? (
        <p className="flex h-18 items-center text-xs text-ink-3">Daily counts didn’t load. They will retry on the next refresh.</p>
      ) : (
        <div className="relative pr-1 pl-8 max-sm:mt-3">
        <div className="absolute top-0 bottom-4 left-0 flex flex-col justify-between text-xs leading-none text-ink-3 tabular-nums" aria-hidden="true">
          <span title="Busiest day">{data ? formatCompact(peak) : ''}</span>
          <span>{data ? 0 : ''}</span>
        </div>
        <div
          ref={trackRef}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={() => {
            drag.current = null;
            setDraft(null);
          }}
          onPointerLeave={() => setHovered(null)}
          className="relative h-18 cursor-crosshair touch-pan-y select-none"
        >
          <div className="absolute inset-x-0 top-0 bottom-4 flex items-end border-y border-line" aria-hidden="true">
            {days.slice(first).map((day, offset) => {
              const i = first + offset;
              const active = i >= from && i <= to;
              return (
                <div key={day.date || i} className="flex h-full flex-1 items-end px-px">
                  <div
                    className={`flex w-full flex-col justify-end overflow-hidden rounded-t-[2px] transition-opacity duration-150 ${
                      active ? '' : hovered === i ? 'opacity-65' : 'opacity-40'
                    }`}
                    style={{ height: `${(day.total / peak) * 100}%` }}
                  >
                    <div className="flex-1 bg-accent" />
                    <div className="bg-conflict-fill" style={{ height: `${day.total ? (day.conflict / day.total) * 100 : 0}%` }} />
                  </div>
                </div>
              );
            })}
          </div>

          {available && (
            <div
              className="absolute -top-0.5 bottom-3.5 cursor-grab rounded-[4px] border border-accent bg-accent/8 active:cursor-grabbing"
              style={{ left: `${((from - first) / count) * 100}%`, width: `${(span / count) * 100}%` }}
            >
              {(['start', 'end'] as const).map((edge) => (
                <span
                  key={edge}
                  role="slider"
                  tabIndex={0}
                  data-handle={edge}
                  aria-label={edge === 'start' ? 'Start date' : 'End date'}
                  aria-valuemin={0}
                  aria-valuemax={last}
                  aria-valuenow={edge === 'start' ? from : to}
                  aria-valuetext={formatDate(dayAt(edge === 'start' ? from : to))}
                  onKeyDown={onHandleKey(edge)}
                  className={`absolute top-1/2 h-6 w-1 -translate-y-1/2 cursor-ew-resize rounded-full bg-ink before:absolute before:-inset-x-2.5 before:-inset-y-4 pointer-coarse:before:-inset-x-5 ${
                    edge === 'start' ? '-left-[2.5px]' : '-right-[2.5px]'
                  }`}
                />
              ))}
            </div>
          )}

          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-3 text-xs leading-3 text-ink-3 tabular-nums" aria-hidden="true">
            {days.slice(first).map((day, offset) => {
              const i = first + offset;
              return (last - i) % LABEL_EVERY === 0 ? (
                <span
                  key={i}
                  className={`absolute whitespace-nowrap ${i === last ? 'right-0' : '-translate-x-1/2'}`}
                  style={i === last ? undefined : { left: `${((offset + 0.5) / count) * 100}%` }}
                >
                  {formatDay(day.date)}
                </span>
              ) : null;
            })}
          </div>
        </div>
        </div>
      )}
    </section>
  );
};
