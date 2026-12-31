import type { ReactNode } from 'react';

export type BarListItem = {
  key: string;
  label: string;
  value: number;
  leading?: ReactNode;
  href?: string;
};

/** Ranked values. The bar sits under the label so long names are never squeezed. */
export const BarList = ({ items, unit }: { items: BarListItem[]; unit: string }) => {
  const max = Math.max(1, ...items.map((item) => item.value));
  return (
    <ol className="flex flex-1 flex-col justify-between gap-1 px-5 pt-1 pb-5">
      {items.map((item) => (
        <li key={item.key} className="flex items-center gap-3 py-1">
          {item.leading}
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-3">
              {item.href ? (
                <a
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="truncate text-ui text-ink underline-offset-3 hover:underline"
                >
                  {item.label}
                </a>
              ) : (
                <span className="truncate text-ui text-ink">{item.label}</span>
              )}
              <span className="text-ui text-ink-2 tabular-nums" title={`${item.value.toLocaleString()} ${unit}`}>
                {item.value.toLocaleString()}
              </span>
            </div>
            <div className="mt-1.5 h-1 rounded-full bg-raised">
              <div
                className="h-full rounded-full bg-accent/75"
                style={{ width: `${(item.value / max) * 100}%` }}
              />
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
};
