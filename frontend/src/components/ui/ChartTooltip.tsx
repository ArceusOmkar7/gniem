import type { ReactNode } from 'react';

export const ChartTooltip = ({
  title,
  rows,
}: {
  title: ReactNode;
  rows: { label: string; value: string; color?: string }[];
}) => (
  <div className="min-w-40 rounded-control border border-line-strong bg-panel px-3 py-2.5 text-xs shadow-pop">
    <div className="mb-1.5 font-medium text-ink">{title}</div>
    {rows.map((row) => (
      <div key={row.label} className="flex items-center justify-between gap-6 py-0.5 text-ink-2">
        <span className="flex items-center gap-2">
          {row.color && <span className="size-2 rounded-full" style={{ background: row.color }} />}
          {row.label}
        </span>
        <span className="font-medium text-ink tabular-nums">{row.value}</span>
      </div>
    ))}
  </div>
);
