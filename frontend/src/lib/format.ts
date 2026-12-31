/** Display helpers shared by every panel. */

function toDate(value: string): Date | null {
  const compact = /^(\d{4})(\d{2})(\d{2})$/.exec(value);
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  const parts = compact ?? iso;
  if (!parts) return null;
  return new Date(Number(parts[1]), Number(parts[2]) - 1, Number(parts[3]));
}

const dayMonth = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });
const dayMonthYear = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

/** "8 Jul" */
export function formatDay(value: string): string {
  const d = toDate(value);
  return d ? dayMonth.format(d) : value;
}

/** "8 Jul 2026" */
export function formatDate(value: string): string {
  const d = toDate(value);
  return d ? dayMonthYear.format(d) : value;
}

/** "1 – 8 Jul 2026", "28 Jun – 8 Jul 2026", or a single date when both ends match. */
export function formatRange(start: string, end: string): string {
  if (start === end) return formatDate(start);
  if (start.slice(0, 7) === end.slice(0, 7)) return `${toDate(start)?.getDate()} – ${formatDate(end)}`;
  const sameYear = start.slice(0, 4) === end.slice(0, 4);
  return `${sameYear ? formatDay(start) : formatDate(start)} – ${formatDate(end)}`;
}

/** "3 hr ago" */
export function formatAgo(iso: string | null | undefined): string {
  if (!iso) return 'never';
  const minutes = Math.floor((Date.now() - new Date(iso).getTime()) / 60_000);
  if (Number.isNaN(minutes)) return 'never';
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.floor(hours / 24);
  return days === 1 ? '1 day ago' : `${days} days ago`;
}

/** "3 d 4 hr", "12 min" */
export function formatDuration(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr ${minutes % 60} min`;
  return `${Math.floor(hours / 24)} d ${hours % 24} hr`;
}

/** 1,250 -> "1.3K". Trims a trailing .0 so axis ticks stay short but distinct. */
export function formatCompact(value: number): string {
  const trim = (n: number) => n.toFixed(1).replace(/\.0$/, '');
  if (value >= 1_000_000) return `${trim(value / 1_000_000)}M`;
  if (value >= 1_000) return `${trim(value / 1_000)}K`;
  return String(value);
}

export function formatSigned(value: number, digits = 1): string {
  const text = Math.abs(value).toFixed(digits);
  if (Number(text) === 0) return text;
  return `${value > 0 ? '+' : '−'}${text}`;
}

export function formatPercent(ratio: number, digits = 1): string {
  return `${(ratio * 100).toFixed(digits)}%`;
}

/** GDELT names arrive lower-cased: "ursula von der leyen" -> "Ursula von der Leyen". */
export function formatName(name: string): string {
  if (name !== name.toLowerCase()) return name;
  const particles = new Set(['of', 'the', 'and', 'for', 'von', 'der', 'de', 'la', 'al', 'bin', 'van', 'da']);
  return name
    .split(' ')
    .map((word, i) => (i > 0 && particles.has(word) ? word : word.charAt(0).toUpperCase() + word.slice(1)))
    .join(' ');
}

export function hostname(url: string | undefined): string {
  if (!url) return 'Unknown source';
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return 'Unknown source';
  }
}

export function daysInRange(start: string, end: string): number {
  const from = toDate(start);
  const to = toDate(end);
  return from && to ? Math.round((to.getTime() - from.getTime()) / 86_400_000) + 1 : 1;
}
