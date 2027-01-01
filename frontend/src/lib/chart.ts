/** Axis props shared by every Recharts plot. Colours resolve through CSS variables. */
export const axisProps = {
  stroke: 'var(--color-line)',
  tick: { fill: 'var(--color-ink-3)', fontSize: 12 },
  tickLine: false,
  axisLine: false,
} as const;

export const cursorProps = { stroke: 'var(--color-line-strong)', strokeWidth: 1 } as const;

/** Round tick values from zero: 0, 50, 100 instead of 0, 35, 70, 105. */
export function niceTicks(values: number[], count = 4): number[] {
  const max = Math.max(1, ...values);
  const rough = max / (count - 1);
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step = Math.max(1, [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => s * (count - 1) >= max) ?? rough);
  const ticks = [0];
  while (ticks[ticks.length - 1] < max) ticks.push(ticks[ticks.length - 1] + step);
  return ticks;
}

export const yAxis = (values: number[], count?: number) => {
  const ticks = niceTicks(values, count);
  return { ticks, domain: [0, ticks[ticks.length - 1]] as [number, number] };
};
