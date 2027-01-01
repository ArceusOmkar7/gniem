import type { ReactNode } from 'react';

export type BarListItem = {
  key: string;
  label: string;
  value: number;
  leading?: ReactNode;
  href?: string;
  /** Change against the period before. Null: not listed then. */
  change?: number | null;
};

const Change = ({ value }: { value: number | null | undefined }) => {
  if (value === undefined) return null;
  if (value === null) return <span className="text-xs text-ink-3">new</span>;
  const percent = Math.round(value * 100);
  return (
    <span
      className={`text-xs ${Math.abs(percent) >= 20 ? 'font-semibold text-ink' : 'text-ink-3'}`}
      title="Against the period before. Bold from 20% up or down."
    >
      {percent > 0 ? '+' : percent < 0 ? '−' : ''}
      {Math.abs(percent)}%
    </span>
  );
};

/** Ranked values. The bar sits under the label so long names are never squeezed. */
export const BarList = ({
  items,
  unit,
}: {
  items: BarListItem[];
  unit: string;
}) => {
  const max = Math.max(1, ...items.map((item) => item.value));
  return (
    <ol className="flex flex-1 flex-col justify-between px-4 sm:px-5 pb-3">
      {items.map((item) => (
        <li key={item.key} className="flex h-11 max-h-11 items-center gap-3">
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
              <span className="flex shrink-0 items-baseline gap-2 text-ui text-ink-2 tabular-nums" title={`${item.value.toLocaleString()} ${unit}`}>
                <Change value={item.change} />
                {item.value.toLocaleString()}
              </span>
            </div>
            <div className="mt-1.5 h-1 rounded-full bg-raised">
              <div
                className="h-full rounded-full bg-volume"
                style={{ width: `${(item.value / max) * 100}%` }}
              />
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
};
