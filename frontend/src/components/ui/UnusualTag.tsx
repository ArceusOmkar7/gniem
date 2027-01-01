/** The outer ring that means "unusual" on the maps, in the legend and in lists. */
export const UnusualMark = ({ className = 'size-3.5' }: { className?: string }) => (
  <svg viewBox="0 0 16 16" className={`shrink-0 text-ink ${className}`} aria-hidden="true">
    <circle cx="8" cy="8" r="3.6" fill="currentColor" fillOpacity="0.45" />
    <circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" strokeWidth="1.3" />
  </svg>
);

export const UnusualTag = () => (
  // Inside a narrow @container only the mark shows.
  <span title="Unusual activity in the last 24 hours" className="inline-flex shrink-0 items-baseline gap-1 text-xs text-ink-2">
    <UnusualMark className="size-3 translate-y-[1.5px]" />
    <span className="@max-[20rem]:sr-only">Unusual</span>
  </span>
);
