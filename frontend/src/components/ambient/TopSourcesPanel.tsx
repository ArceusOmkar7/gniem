import { useQuery } from '@tanstack/react-query';

import { useScopedGeo } from '../../hooks/useScopedGeo';
import { useStore } from '../../store/useStore';
import { apiService } from '../../services/api';
import { BarList } from '../ui/BarList';
import { Panel, PanelMessage, SkeletonRows } from '../ui/Panel';

const LIMIT = 9;

export const TopSourcesPanel = ({
  themeCategory,
  className,
}: {
  themeCategory: string | null;
  className?: string;
}) => {
  const { dateRange, dateWindowReady, eventRootCodes } = useStore();
  const geoFilter = useScopedGeo();

  const { data, isError } = useQuery({
    queryKey: ['top-sources', dateRange, eventRootCodes, geoFilter, themeCategory],
    queryFn: () => apiService.getTopSources(dateRange[0], dateRange[1], eventRootCodes, geoFilter, themeCategory, LIMIT),
    enabled: dateWindowReady,
    staleTime: 60_000,
  });

  return (
    <Panel title="Top sources" note="events" className={className}>
      {isError ? (
        <PanelMessage title="Sources didn’t load" detail="They will retry on the next refresh." />
      ) : !data ? (
        <SkeletonRows rows={LIMIT} />
      ) : data.data.length === 0 ? (
        <PanelMessage title="No sources in this range" detail="Widen the date range or clear a filter." />
      ) : (
        <BarList
          unit="events"
          items={data.data.map((item) => ({
            key: item.name,
            label: item.name,
            value: item.count,
            href: `https://${item.name}`,
          }))}
        />
      )}
    </Panel>
  );
};
