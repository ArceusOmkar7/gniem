/** Renders "India (IN)" with the code de-emphasised, so names scan first. */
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
    <span className={`truncate ${className}`} title={suffix ? `${name} (${suffix})` : name}>
      {name}
      {suffix && <span className="text-[max(0.75rem,0.75em)] font-normal tracking-normal text-ink-3"> ({suffix})</span>}
    </span>
  );
};
