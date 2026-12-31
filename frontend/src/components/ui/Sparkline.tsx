/**
 * Decorative trend beside a headline number; the full chart carries the values.
 * The period before is drawn faintly, so the line agrees with the stated change.
 */
export const Sparkline = ({ before, values, color }: { before: number[]; values: number[]; color: string }) => {
  if (values.length < 3) return null;
  const all = [...before, ...values];
  const min = Math.min(...all);
  const range = Math.max(...all) - min || 1;
  const points = all.map((v, i) => `${(2 + (i / (all.length - 1)) * 92).toFixed(1)},${(27 - ((v - min) / range) * 24).toFixed(1)}`);
  const current = points.slice(before.length);
  const [lastX, lastY] = points[points.length - 1].split(',');
  const line = { fill: 'none', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  return (
    <svg viewBox="0 0 98 30" className="h-7.5 w-24.5 shrink-0" aria-hidden="true">
      {before.length > 0 && (
        <polyline points={points.slice(0, before.length + 1).join(' ')} stroke="var(--color-line-strong)" {...line} />
      )}
      <polyline points={current.join(' ')} stroke={color} {...line} />
      <circle cx={lastX} cy={lastY} r="2.25" fill={color} />
    </svg>
  );
};
