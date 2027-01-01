import type { ReactNode } from 'react';

type PanelProps = {
  title: string;
  /** Muted context beside the title, e.g. a count or a unit. */
  note?: ReactNode;
  /** Rendered next to the title, e.g. an InfoTip. */
  info?: ReactNode;
  actions?: ReactNode;
  hideNoteOnPhone?: boolean;
  className?: string;
  children: ReactNode;
};

export const Panel = ({ title, note, info, actions, hideNoteOnPhone, className = '', children }: PanelProps) => (
  <section className={`panel flex min-w-0 flex-col ${className}`}>
    <header className="flex min-h-14 shrink-0 items-center justify-between gap-x-4 gap-y-2 px-4 sm:px-5 py-2.5 @max-sm:flex-wrap">
      <div className="flex min-w-0 items-baseline gap-2">
        <span className="flex shrink-0 items-center gap-0.5">
          <h2 className="text-base font-semibold tracking-[-0.005em] text-ink">{title}</h2>
          {info}
        </span>
        {note != null && <span className={`truncate text-xs text-ink-3 ${hideNoteOnPhone ? 'max-sm:hidden' : ''}`}>{note}</span>}
      </div>
      {actions}
    </header>
    {children}
  </section>
);

/** Empty and error states share one shape so a failed panel never looks broken. */
export const PanelMessage = ({
  title,
  detail,
  action,
}: {
  title: string;
  detail?: string;
  action?: ReactNode;
}) => (
  <div className="flex h-full min-h-32 flex-1 flex-col items-center justify-center gap-1 px-6 py-8 text-center">
    <p className="text-ui font-medium text-ink-2">{title}</p>
    {detail && <p className="max-w-[42ch] text-xs leading-relaxed text-ink-3">{detail}</p>}
    {action && <div className="mt-3">{action}</div>}
  </div>
);

export const SkeletonRows = ({ rows, className = 'h-9' }: { rows: number; className?: string }) => (
  <div className="flex flex-col gap-3 px-4 sm:px-5 pt-1 pb-5" aria-busy="true" aria-label="Loading">
    {Array.from({ length: rows }, (_, i) => (
      <div key={i} className={`skeleton ${className}`} />
    ))}
  </div>
);
