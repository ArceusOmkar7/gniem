/** Decorative trend beside a headline number; the full chart carries the values. */
export const Sparkline = ({ values, color }: { values: number[]; color: string }) => {
  if (values.length < 3) return null;
  const min = Math.min(...values);
  const range = Math.max(...values) - min || 1;
  const points = values.map((v, i) => [2 + (i / (values.length - 1)) * 80, 26 - ((v - min) / range) * 22] as const);
  const [lastX, lastY] = points[points.length - 1];
  return (
    <svg viewBox="0 0 86 30" className="h-7.5 w-21.5 shrink-0" aria-hidden="true">
      <polyline
        points={points.map((p) => p.join(',')).join(' ')}
        fill="none"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={lastX} cy={lastY} r="2.25" fill={color} />
    </svg>
  );
};
