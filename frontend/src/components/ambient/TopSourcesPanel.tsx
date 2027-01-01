import { COVERAGE_ROWS, useCoverageChange, useTopSources } from '../../hooks/useCoverage';
import { BarList } from '../ui/BarList';
import { Panel, PanelMessage, SkeletonRows } from '../ui/Panel';

export const TopSourcesPanel = ({
  themeCategory,
  className,
}: {
  themeCategory: string | null;
  className?: string;
}) => {
  const { data, isError } = useTopSources(themeCategory);
  const changeOf = useCoverageChange('sources', themeCategory);

  return (
    <Panel title="Top sources" note="events, change on the period before" className={className}>
      {isError ? (
        <PanelMessage title="Sources didn’t load" detail="They will retry on the next refresh." />
      ) : !data ? (
        <SkeletonRows rows={COVERAGE_ROWS} />
      ) : data.data.length === 0 ? (
        <PanelMessage title="No sources in this range" detail="Widen the date range or clear a filter." />
      ) : (
        <BarList
          unit="events"
          items={data.data.map((item) => ({
            key: item.name,
            label: item.name,
            value: item.count,
            change: changeOf(item.name, item.count),
            href: `https://${item.name}`,
          }))}
        />
      )}
    </Panel>
  );
};
