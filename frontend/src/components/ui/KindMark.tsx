/** Conflict, neutral or cooperative. Shape says it as well as colour, the same way everywhere. */
// eslint-disable-next-line react-refresh/only-export-components -- the vocabulary belongs with its mark
export const KINDS = {
  conflict: { label: 'Conflict', mark: 'rotate-45 rounded-[1.5px] bg-conflict' },
  neutral: { label: 'Neutral', mark: 'rounded-full border-[1.5px] border-neutral' },
  cooperative: { label: 'Cooperative', mark: 'rounded-full bg-coop' },
};
export type Kind = keyof typeof KINDS;

export const KindMark = ({ kind }: { kind: Kind }) => (
  <span role="img" aria-label={KINDS[kind].label} title={KINDS[kind].label} className={`inline-block size-2 shrink-0 ${KINDS[kind].mark}`} />
);
