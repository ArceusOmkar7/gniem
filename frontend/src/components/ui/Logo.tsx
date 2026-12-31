/**
 * The GNIEM mark: a G drawn as an open globe, with an event on its edge.
 * public/favicon.svg carries the same paths on a tile; change them together.
 */
export const Logo = ({ className = 'size-7' }: { className?: string }) => (
  <svg viewBox="4 4 24 24" className={className} aria-hidden="true">
    <path
      d="M19.4 6.6A10 10 0 1 0 26 16H16.6"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <circle cx="24.3" cy="9.3" r="2.5" fill="var(--color-conflict)" />
  </svg>
);
