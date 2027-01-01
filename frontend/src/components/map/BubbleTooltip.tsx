import type { CountryBubble } from '../../hooks/useCountryBubbles';
import { threatSeverity } from '../../lib/severity';
import { ChartTooltip } from '../ui/ChartTooltip';

export type HoveredBubble = CountryBubble & { x: number; y: number };

export const BubbleTooltip = ({ hovered }: { hovered: HoveredBubble | null }) =>
  hovered && (
    <div className="pointer-events-none absolute z-20" style={{ left: hovered.x + 14, top: hovered.y + 14 }}>
      <ChartTooltip
        title={`${hovered.name} (${hovered.code})`}
        rows={[
          { label: 'Events', value: Number(hovered.total).toLocaleString() },
          {
            label: 'Threat',
            value: hovered.score == null ? '–' : `${hovered.score} ${threatSeverity(hovered.score).label.toLowerCase()}`,
          },
          ...(hovered.unusual ? [{ label: 'Last 24 hours', value: 'Unusual' }] : []),
        ]}
      />
    </div>
  );
