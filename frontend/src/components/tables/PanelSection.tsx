import type { ReactNode } from 'react';

/** Sections in the side panel are separated by space and a hairline, never boxed. */
export const PanelSection = ({
  title,
  note,
  info,
  className = '',
  children,
}: {
  title: string;
  note?: ReactNode;
  info?: ReactNode;
  className?: string;
  children: ReactNode;
}) => (
  <section className={`border-b border-line px-4 sm:px-5 py-5 last:border-b-0 ${className}`}>
    <div className="mb-3 flex flex-wrap items-baseline gap-x-2">
      <span className="flex items-center gap-0.5">
        <h3 className="text-sm font-semibold tracking-[-0.005em] text-ink">{title}</h3>
        {info}
      </span>
      {note && <span className="text-xs text-ink-3">{note}</span>}
    </div>
    {children}
  </section>
);

export const Tag = ({ children, count }: { children: ReactNode; count?: number }) => (
  <span className="inline-flex max-w-full items-center gap-1.5 rounded-control bg-raised px-2 py-1 text-xs text-ink-2">
    <span className="truncate">{children}</span>
    {count != null && <span className="text-ink-3 tabular-nums">{count.toLocaleString()}</span>}
  </span>
);
