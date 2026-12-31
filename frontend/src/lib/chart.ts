/** Axis props shared by every Recharts plot. Colours resolve through CSS variables. */
export const axisProps = {
  stroke: 'var(--color-line)',
  tick: { fill: 'var(--color-ink-3)', fontSize: 12 },
  tickLine: false,
  axisLine: false,
} as const;

export const cursorProps = { stroke: 'var(--color-line-strong)', strokeWidth: 1 } as const;
