import { threatSeverity } from '../../lib/severity';

/** Threat score. Critical is filled and elevated is tinted, so the levels differ by more than hue. */
export const ScoreCell = ({ score }: { score: number | undefined }) => {
  if (score == null) return <span className="text-center text-ink-3">–</span>;
  const { label } = threatSeverity(score);
  const style =
    score > 70 ? 'bg-conflict text-panel' : score > 50 ? 'bg-elevated-fill/20 text-elevated-deep ring-1 ring-elevated-fill ring-inset' : 'text-ink';
  return (
    <span title={`${label} threat`} className={`rounded-[5px] text-center leading-5.5 font-semibold tabular-nums ${style}`}>
      {score}
    </span>
  );
};
