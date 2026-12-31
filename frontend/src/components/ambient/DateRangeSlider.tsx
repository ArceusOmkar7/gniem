import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CalendarDays } from 'lucide-react';

import { apiService } from '../../services/api';
import { useStore } from '../../store/useStore';
import { formatDate } from '../../lib/format';

type DayWindow = {
  min: Date;
  max: Date;
  totalDays: number;
};

type PresetWindow = {
  label: string;
  days: number | 'full';
};

const DAY_MS = 24 * 60 * 60 * 1000;
const PRESET_WINDOWS: PresetWindow[] = [
  { label: '1 day', days: 1 },
  { label: '3 days', days: 3 },
  { label: '7 days', days: 7 },
  { label: '14 days', days: 14 },
  { label: 'All', days: 'full' },
];

function normalizeLocalDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function parseIsoDay(value: string): Date | null {
  const parts = value.split('-');
  if (parts.length !== 3) return null;
  const y = Number(parts[0]);
  const m = Number(parts[1]);
  const day = Number(parts[2]);
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(day)) return null;
  const parsed = new Date(y, m - 1, day);
  if (Number.isNaN(parsed.getTime())) return null;
  return normalizeLocalDay(parsed);
}

function toIsoDay(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function addDays(base: Date, days: number): Date {
  const next = new Date(base);
  next.setDate(next.getDate() + days);
  return normalizeLocalDay(next);
}

function diffDays(start: Date, end: Date): number {
  return Math.round((normalizeLocalDay(end).getTime() - normalizeLocalDay(start).getTime()) / DAY_MS);
}

function clampDate(d: Date, min: Date, max: Date): Date {
  const value = normalizeLocalDay(d).getTime();
  const minTs = normalizeLocalDay(min).getTime();
  const maxTs = normalizeLocalDay(max).getTime();
  return new Date(Math.max(minTs, Math.min(value, maxTs)));
}

function resolveWindow(
  lastUpdatedAt: string | null | undefined,
  coverageDays: number | null | undefined
): DayWindow | null {
  if (!lastUpdatedAt) return null;
  const parsed = new Date(lastUpdatedAt);
  if (Number.isNaN(parsed.getTime())) return null;
  const max = normalizeLocalDay(parsed);
  const safeCoverage = Math.max(1, Number.isFinite(coverageDays ?? 0) ? Number(coverageDays) : 1);
  const min = addDays(max, -(safeCoverage - 1));
  return {
    min,
    max,
    totalDays: diffDays(min, max) + 1,
  };
}

function indicesFromDateRange(
  window: DayWindow,
  startIso: string,
  endIso: string
): { startIdx: number; endIdx: number } {
  const rawStart = parseIsoDay(startIso) ?? window.min;
  const rawEnd = parseIsoDay(endIso) ?? window.max;

  const safeStart = clampDate(rawStart, window.min, window.max);
  const safeEnd = clampDate(rawEnd, window.min, window.max);

  // Always maintain start <= end
  const orderedStart = safeStart.getTime() <= safeEnd.getTime() ? safeStart : safeEnd;
  const orderedEnd = safeStart.getTime() <= safeEnd.getTime() ? safeEnd : safeStart;

  return {
    startIdx: diffDays(window.min, orderedStart),
    endIdx: diffDays(window.min, orderedEnd),
  };
}

export const DateRangeSlider = () => {
  const { dateRange, setDateRange } = useStore();
  const [startIdx, setStartIdx] = useState(0);
  const [endIdx, setEndIdx] = useState(0);

  // Refs for the hidden native date picker inputs
  const startPickerRef = useRef<HTMLInputElement>(null);
  const endPickerRef = useRef<HTMLInputElement>(null);

  const healthQuery = useQuery({
    queryKey: ['health'],
    queryFn: apiService.getHealth,
    staleTime: 60_000,
    refetchInterval: 60_000,
    retry: 1,
  });

  const availableWindow = useMemo(
    () => resolveWindow(
      healthQuery.data?.hot_tier.last_updated_at,
      healthQuery.data?.hot_tier.coverage_days
    ),
    [healthQuery.data?.hot_tier.coverage_days, healthQuery.data?.hot_tier.last_updated_at]
  );

  // Daily volume over the whole window, so a range can be picked around a spike.
  const volumeQuery = useQuery({
    queryKey: ['window-volume', healthQuery.data?.hot_tier.last_updated_at?.slice(0, 10), availableWindow?.totalDays],
    queryFn: () => apiService.getDailyTrend(toIsoDay(availableWindow!.min), toIsoDay(availableWindow!.max)),
    enabled: !!availableWindow,
    staleTime: 1000 * 60 * 30,
  });
  const volumes = useMemo(() => {
    const byDay = new Map((volumeQuery.data?.data ?? []).map((day) => [day.date, day.total]));
    const totals = Array.from({ length: availableWindow?.totalDays ?? 0 }, (_, i) =>
      byDay.get(toIsoDay(addDays(availableWindow!.min, i))) ?? 0
    );
    const max = Math.max(1, ...totals);
    return totals.map((total) => total / max);
  }, [volumeQuery.data, availableWindow]);

  useEffect(() => {
    if (!availableWindow) return;
    const indices = indicesFromDateRange(availableWindow, dateRange[0], dateRange[1]);
    // Defer state updates to avoid synchronous setState inside useEffect
    queueMicrotask(() => {
      setStartIdx((prev) => (prev === indices.startIdx ? prev : indices.startIdx));
      setEndIdx((prev) => (prev === indices.endIdx ? prev : indices.endIdx));
    });
  }, [availableWindow, dateRange]);

  const minIdx = 0;
  const maxIdx = Math.max(0, (availableWindow?.totalDays ?? 1) - 1);
  const disabled = !availableWindow || maxIdx <= 0;

  const selectedStart = availableWindow ? addDays(availableWindow.min, startIdx) : null;
  const selectedEnd = availableWindow ? addDays(availableWindow.min, endIdx) : null;
  const selectedSpan = selectedStart && selectedEnd ? diffDays(selectedStart, selectedEnd) + 1 : 0;

  const trackStartPct = maxIdx === 0 ? 0 : (startIdx / maxIdx) * 100;
  const trackEndPct = maxIdx === 0 ? 100 : (endIdx / maxIdx) * 100;
  const activeTrackStyle = {
    left: `${trackStartPct}%`,
    width: `${Math.max(0, trackEndPct - trackStartPct)}%`,
  };

  const commitDateRange = (nextStartIdx: number, nextEndIdx: number) => {
    if (!availableWindow) return;
    // Guard: always ensure start <= end before committing
    const safeStart = Math.min(nextStartIdx, nextEndIdx);
    const safeEnd = Math.max(nextStartIdx, nextEndIdx);
    const nextStart = toIsoDay(addDays(availableWindow.min, safeStart));
    const nextEnd = toIsoDay(addDays(availableWindow.min, safeEnd));
    if (dateRange[0] !== nextStart || dateRange[1] !== nextEnd) {
      setDateRange([nextStart, nextEnd]);
    }
  };

  const onStartChange = (value: number) => {
    // Clamp: start must not exceed end
    const next = Math.min(value, endIdx);
    setStartIdx(next);
    commitDateRange(next, endIdx);
  };

  const onEndChange = (value: number) => {
    // Clamp: end must not be before start
    const next = Math.max(value, startIdx);
    setEndIdx(next);
    commitDateRange(startIdx, next);
  };

  // When thumbs are at the same position (or start >= end), elevate start thumb
  // so the user can drag it to the left. Otherwise end thumb is on top.
  const startThumbZ = startIdx >= endIdx ? 4 : 3;
  const endThumbZ = startIdx >= endIdx ? 3 : 4;

  const applyPreset = (preset: PresetWindow) => {
    if (!availableWindow) return;
    if (preset.days === 'full') {
      setStartIdx(minIdx);
      setEndIdx(maxIdx);
      commitDateRange(minIdx, maxIdx);
      return;
    }
    const span = Math.min(preset.days, maxIdx + 1);
    const nextEnd = maxIdx;
    const nextStart = Math.max(minIdx, nextEnd - span + 1);
    setStartIdx(nextStart);
    setEndIdx(nextEnd);
    commitDateRange(nextStart, nextEnd);
  };

  const isPresetActive = (preset: PresetWindow): boolean => {
    if (!availableWindow) return false;
    if (preset.days === 'full') {
      return startIdx === minIdx && endIdx === maxIdx;
    }
    const span = Math.min(preset.days, maxIdx + 1);
    const expectedEnd = maxIdx;
    const expectedStart = Math.max(minIdx, expectedEnd - span + 1);
    return startIdx === expectedStart && endIdx === expectedEnd;
  };

  // Open the native browser date picker
  const openDatePicker = (which: 'start' | 'end') => {
    const ref = which === 'start' ? startPickerRef : endPickerRef;
    if (!ref.current) return;
    try {
      ref.current.showPicker();
    } catch {
      ref.current.focus();
    }
  };

  // Handle native date input changes
  const handleDatePickerChange = (which: 'start' | 'end', isoValue: string) => {
    if (!availableWindow || !isoValue) return;
    const parsed = parseIsoDay(isoValue);
    if (!parsed) return;
    const clamped = clampDate(parsed, availableWindow.min, availableWindow.max);
    const idx = diffDays(availableWindow.min, clamped);

    if (which === 'start') {
      // Ensure start <= end; if selected start > end, push end up to start
      const safeStart = idx;
      const safeEnd = Math.max(endIdx, safeStart);
      setStartIdx(safeStart);
      setEndIdx(safeEnd);
      commitDateRange(safeStart, safeEnd);
    } else {
      // Ensure end >= start; if selected end < start, push start down to end
      const safeEnd = idx;
      const safeStart = Math.min(startIdx, safeEnd);
      setStartIdx(safeStart);
      setEndIdx(safeEnd);
      commitDateRange(safeStart, safeEnd);
    }
  };

  const fields = [
    {
      which: 'start' as const,
      label: 'From',
      ref: startPickerRef,
      date: selectedStart,
      min: availableWindow?.min,
      max: selectedEnd ?? undefined,
    },
    {
      which: 'end' as const,
      label: 'To',
      ref: endPickerRef,
      date: selectedEnd,
      min: selectedStart ?? undefined,
      max: availableWindow?.max,
    },
  ];

  if (!availableWindow) {
    return (
      <p className="p-5 text-ui text-ink-2">
        {healthQuery.isLoading
          ? 'Checking which dates are available.'
          : 'The server didn’t report which dates it has, so the range can’t be changed yet.'}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-5 p-5">
      <div className="grid grid-cols-5 gap-1 rounded-control border border-line bg-well p-0.5">
        {PRESET_WINDOWS.map((preset) => {
          const active = isPresetActive(preset);
          return (
            <button
              key={preset.label}
              type="button"
              disabled={disabled}
              aria-pressed={active}
              onClick={() => applyPreset(preset)}
              className={`h-7 rounded-[5px] text-ui font-medium transition-colors duration-150 ${
                active ? 'bg-selected text-selected-ink shadow-[0_1px_2px_rgb(0_0_0/0.12)]' : 'text-ink-3 hover:text-ink'
              }`}
            >
              {preset.label}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-2 gap-3">
        {fields.map((field) => (
          <div key={field.which} className="relative">
            <span className="mb-1.5 block text-xs text-ink-3">{field.label}</span>
            <button
              type="button"
              disabled={disabled}
              onClick={() => openDatePicker(field.which)}
              className="control h-9 w-full justify-between"
            >
              <span className="text-ink tabular-nums">{field.date ? formatDate(toIsoDay(field.date)) : '–'}</span>
              <CalendarDays size={14} className="text-ink-3" />
            </button>
            {/* Opened through showPicker(); the button above is the visible control. */}
            <input
              ref={field.ref}
              type="date"
              tabIndex={-1}
              aria-hidden="true"
              min={field.min ? toIsoDay(field.min) : undefined}
              max={field.max ? toIsoDay(field.max) : undefined}
              value={field.date ? toIsoDay(field.date) : ''}
              onChange={(e) => handleDatePickerChange(field.which, e.target.value)}
              className="pointer-events-none absolute bottom-0 left-0 size-0 opacity-0"
            />
          </div>
        ))}
      </div>

      <div>
        <div className="flex h-12 items-end gap-px px-2" aria-hidden="true">
          {volumes.map((volume, i) => (
            <span
              key={i}
              className={`min-h-px flex-1 rounded-t-[1px] ${i >= startIdx && i <= endIdx ? 'bg-accent' : 'bg-line-strong'}`}
              style={{ height: `${volume * 100}%` }}
            />
          ))}
        </div>
        <div className="relative h-6 select-none">
          <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-raised" />
          <div className="absolute top-1/2 h-1 -translate-y-1/2 rounded-full bg-accent" style={activeTrackStyle} />
          <input
            type="range"
            min={minIdx}
            max={maxIdx}
            value={startIdx}
            onChange={(e) => onStartChange(Number(e.target.value))}
            disabled={disabled}
            aria-label="Start date"
            aria-valuetext={selectedStart ? formatDate(toIsoDay(selectedStart)) : undefined}
            style={{ zIndex: startThumbZ }}
            className="range-thumb absolute inset-0 size-full appearance-none bg-transparent"
          />
          <input
            type="range"
            min={minIdx}
            max={maxIdx}
            value={endIdx}
            onChange={(e) => onEndChange(Number(e.target.value))}
            disabled={disabled}
            aria-label="End date"
            aria-valuetext={selectedEnd ? formatDate(toIsoDay(selectedEnd)) : undefined}
            style={{ zIndex: endThumbZ }}
            className="range-thumb absolute inset-0 size-full appearance-none bg-transparent"
          />
        </div>
        <div className="mt-2 flex justify-between text-xs text-ink-3 tabular-nums">
          <span>{formatDate(toIsoDay(availableWindow.min))}</span>
          <span className="font-medium text-ink-2">
            {selectedSpan} {selectedSpan === 1 ? 'day' : 'days'} selected
          </span>
          <span>{formatDate(toIsoDay(availableWindow.max))}</span>
        </div>
      </div>
    </div>
  );
};
