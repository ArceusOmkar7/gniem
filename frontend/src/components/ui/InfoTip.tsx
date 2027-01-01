import { useId } from 'react';
import { Info } from 'lucide-react';

/** A short definition behind an icon, for terms a new analyst may not know. */
export const InfoTip = ({ label, children }: { label: string; children: string }) => {
  const id = useId();
  return (
    <span className="group relative inline-flex">
      <button
        type="button"
        aria-label={`About ${label}`}
        aria-describedby={id}
        className="inline-flex size-5 cursor-help items-center justify-center rounded-full text-ink-3 hover:text-ink"
      >
        <Info size={13} />
      </button>
      <span
        id={id}
        role="tooltip"
        className="pointer-events-none invisible absolute top-full left-1/2 z-40 mt-1 w-60 -translate-x-1/2 rounded-control border border-line-strong bg-panel px-3 py-2 text-left text-xs leading-relaxed font-normal text-ink-2 opacity-0 shadow-pop transition-opacity duration-150 group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100"
      >
        {children}
      </span>
    </span>
  );
};
