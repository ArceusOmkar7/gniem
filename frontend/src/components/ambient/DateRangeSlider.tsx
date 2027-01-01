import { useRef } from 'react';
import { CalendarDays } from 'lucide-react';

import { DATE_PRESETS, useDateWindow } from '../../hooks/useDateWindow';
import { addDays, diffDays, parseIsoDay, toIsoDay } from '../../lib/dateWindow';
import { formatDate } from '../../lib/format';

/** Exact dates. Picking a range by eye happens on the timeline. */
export const DateRangeSlider = () => {
  const { available, isLoading, last, start, end, select, applyPreset, isPreset } = useDateWindow();
  const startPicker = useRef<HTMLInputElement>(null);
  const endPicker = useRef<HTMLInputElement>(null);

  if (!available) {
    return (
      <p className="p-5 text-ui text-ink-2">
        {isLoading
          ? 'Checking which dates are available.'
          : 'The server didn’t report which dates it has, so the range can’t be changed yet.'}
      </p>
    );
  }

  const openPicker = (input: HTMLInputElement | null) => {
    try {
      input?.showPicker();
    } catch {
      input?.focus();
    }
  };
  const pick = (edge: 'start' | 'end', iso: string) => {
    const day = parseIsoDay(iso);
    if (!day) return;
    const index = Math.max(0, Math.min(last, diffDays(available.min, day)));
    if (edge === 'start') select(index, Math.max(end, index));
    else select(Math.min(start, index), index);
  };
  const fields = [
    { edge: 'start' as const, label: 'From', ref: startPicker, index: start },
    { edge: 'end' as const, label: 'To', ref: endPicker, index: end },
  ];
  const isoAt = (index: number) => toIsoDay(addDays(available.min, index));
  const days = end - start + 1;

  return (
    <div className="flex flex-col gap-4 p-4">
      <div className="grid grid-cols-5 gap-0.5 rounded-control border border-line bg-well p-0.5">
        {DATE_PRESETS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            disabled={last <= 0}
            aria-pressed={isPreset(preset.days)}
            onClick={() => applyPreset(preset.days)}
            className={`h-7 rounded-[5px] text-ui font-medium transition-colors duration-150 pointer-coarse:h-10 ${
              isPreset(preset.days) ? 'bg-selected text-selected-ink shadow-[0_1px_2px_rgb(0_0_0/0.12)]' : 'text-ink-3 hover:text-ink'
            }`}
          >
            {preset.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3">
        {fields.map(({ edge, label, ref, index }) => (
          <div key={edge} className="relative">
            <span className="mb-1.5 block text-xs text-ink-3">{label}</span>
            <button type="button" onClick={() => openPicker(ref.current)} className="control h-9 w-full justify-between">
              <span className="text-ink tabular-nums">{formatDate(isoAt(index))}</span>
              <CalendarDays size={14} className="text-ink-3" />
            </button>
            {/* Opened through showPicker(); the button above is the visible control. */}
            <input
              ref={ref}
              type="date"
              tabIndex={-1}
              aria-hidden="true"
              min={isoAt(0)}
              max={isoAt(last)}
              value={isoAt(index)}
              onChange={(event) => pick(edge, event.target.value)}
              className="pointer-events-none absolute bottom-0 left-0 size-0 opacity-0"
            />
          </div>
        ))}
      </div>

      <p className="text-xs leading-relaxed text-ink-3 tabular-nums">
        {days} {days === 1 ? 'day' : 'days'} selected. Recent data covers {formatDate(isoAt(0))} to {formatDate(isoAt(last))}. You can
        also drag across the timeline.
      </p>
    </div>
  );
};
