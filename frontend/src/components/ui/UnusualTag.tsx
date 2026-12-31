/** The double ring that means "unusual" on the maps, in the legend and in lists. */
export const UnusualMark = ({ className = 'size-3.5' }: { className?: string }) => (
  <svg viewBox="0 0 16 16" className={`shrink-0 text-caution ${className}`} aria-hidden="true">
    <circle cx="8" cy="8" r="3.4" fill="none" stroke="currentColor" strokeWidth="2" />
    <circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" strokeWidth="1.2" />
  </svg>
);

export const UnusualTag = () => (
  // Inside a narrow @container only the mark shows.
  <span title="Unusual activity in the last 24 hours" className="inline-flex shrink-0 items-center gap-1 text-xs text-ink-2">
    <UnusualMark className="size-3" />
    <span className="@max-[20rem]:sr-only">Unusual</span>
  </span>
);
