import { ChevronDown, ChevronUp } from 'lucide-react';

/** Footer control under a shortened list. */
export const ShowMore = ({
  open = false,
  onClick,
  className = '',
  children,
}: {
  open?: boolean;
  onClick: () => void;
  className?: string;
  children: string;
}) => {
  const Chevron = open ? ChevronUp : ChevronDown;
  return (
    <div className={`border-t border-line px-1 py-1.5 sm:px-2 ${className}`}>
      <button
        type="button"
        onClick={onClick}
        className="row flex w-full items-center gap-1.5 px-3 py-1.5 text-left text-ui font-medium text-accent"
      >
        {children}
        <Chevron size={14} />
      </button>
    </div>
  );
};
