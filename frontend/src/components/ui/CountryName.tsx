/** Renders "India (IN)". The name may truncate when space is short; the code never does. */
export const CountryName = ({
  display,
  code,
  className = '',
}: {
  display?: string | null;
  code?: string | null;
  className?: string;
}) => {
  const text = display?.trim() || code || 'Unknown';
  const match = /^(.*\S)\s*\(([A-Z0-9]{2,3})\)$/.exec(text);
  const name = match ? match[1] : text;
  const suffix = match ? match[2] : code && code !== text ? code : null;
  return (
    <span className={`flex min-w-0 items-baseline ${className}`} title={suffix ? `${name} (${suffix})` : name}>
      <span className="truncate">{name}</span>
      {suffix && (
        <span className="ml-[0.25em] shrink-0 leading-none text-[max(0.75rem,0.75em)] font-normal tracking-normal text-ink-3">
          ({suffix})
        </span>
      )}
    </span>
  );
};
