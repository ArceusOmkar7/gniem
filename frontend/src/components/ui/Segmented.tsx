import type { ReactNode } from 'react';

type SegmentedProps<T extends string> = {
  label: string;
  value: T;
  options: { value: T; label: string; icon?: ReactNode }[];
  onChange: (value: T) => void;
  className?: string;
};

/** One-of-few switch used for views, map modes and entity types. */
export const Segmented = <T extends string>({
  label,
  value,
  options,
  onChange,
  className = '',
}: SegmentedProps<T>) => (
  <div
    role="group"
    aria-label={label}
    className={`inline-flex h-8 shrink-0 items-center gap-0.5 pointer-coarse:h-11 rounded-control border border-edge bg-well p-0.5 ${className}`}
  >
    {options.map((option) => (
      <button
        key={option.value}
        type="button"
        aria-pressed={option.value === value}
        onClick={() => onChange(option.value)}
        className={`inline-flex h-full items-center gap-1.5 rounded-[5px] px-2.5 text-ui font-medium transition-colors duration-150 ${
          option.value === value ? 'bg-selected text-selected-ink shadow-[0_1px_2px_rgb(0_0_0/0.12)]' : 'text-ink-3 hover:text-ink'
        }`}
      >
        {option.icon && <span className="max-sm:hidden">{option.icon}</span>}
        {option.label}
      </button>
    ))}
  </div>
);
