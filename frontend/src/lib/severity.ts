/** Shared readings of the 0-100 threat score, Goldstein scale and tone. */

export type Severity = { label: string; text: string; bg: string; pill: string };

const LOW: Severity = { label: 'Low', text: 'text-good', bg: 'bg-good', pill: 'bg-good/15' };
const MODERATE: Severity = { label: 'Moderate', text: 'text-caution', bg: 'bg-caution', pill: 'bg-caution/15' };
const ELEVATED: Severity = { label: 'Elevated', text: 'text-elevated', bg: 'bg-elevated-fill', pill: 'bg-elevated/15' };
const CRITICAL: Severity = { label: 'Critical', text: 'text-conflict', bg: 'bg-conflict-fill', pill: 'bg-conflict/15' };

/** Thresholds are mirrored in the backend: 0-30, 31-50, 51-70, 71-100. */
export function threatSeverity(score: number): Severity {
  if (score > 70) return CRITICAL;
  if (score > 50) return ELEVATED;
  if (score > 30) return MODERATE;
  return LOW;
}

export function goldsteinLabel(value: number): string {
  if (value < -5) return 'Highly destabilizing';
  if (value < -2) return 'Moderately destabilizing';
  if (value <= 2) return 'Neutral';
  if (value <= 5) return 'Moderately stabilizing';
  return 'Stabilizing';
}

export function toneLabel(tone: number): string {
  if (tone > 0) return 'Cooperative';
  if (tone >= -1) return 'Neutral';
  if (tone >= -3) return 'Mildly hostile';
  if (tone >= -6) return 'Hostile';
  return 'Severely hostile';
}

export function signText(value: number | null | undefined): string {
  if (!value) return 'text-ink';
  return value < 0 ? 'text-conflict' : 'text-good';
}
