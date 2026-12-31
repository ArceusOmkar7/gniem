import { useMemo, useState } from 'react';
import { useQueries, useQuery } from '@tanstack/react-query';
import { Building2, MapPin } from 'lucide-react';

import { useScopedGeo } from '../../hooks/useScopedGeo';
import { useStore } from '../../store/useStore';
import { apiService } from '../../services/api';
import { formatName } from '../../lib/format';
import { BarList } from '../ui/BarList';
import { Panel, PanelMessage, SkeletonRows } from '../ui/Panel';
import { Segmented } from '../ui/Segmented';

type Tab = 'people' | 'organizations' | 'cities';
type WikiSummary = {
  thumbnail?: { source: string };
  content_urls?: { desktop?: { page?: string } };
} | null;

const LIMIT = 9;
const TABS: { value: Tab; label: string }[] = [
  { value: 'people', label: 'People' },
  { value: 'organizations', label: 'Orgs' },
  { value: 'cities', label: 'Cities' },
];
const FETCHERS = {
  people: apiService.getTopPeople,
  organizations: apiService.getTopOrganizations,
  cities: apiService.getTopCities,
};

const initials = (name: string) => {
  const words = name.split(' ').filter(Boolean);
  return ((words[0]?.[0] ?? '') + (words.length > 1 ? words[words.length - 1][0] : '')).toUpperCase();
};

const Avatar = ({ name, tab, image }: { name: string; tab: Tab; image?: string }) => (
  <span className="relative inline-flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-violet/18 text-[0.6875rem] font-semibold text-violet">
    {tab === 'people' ? initials(name) : tab === 'organizations' ? <Building2 size={14} /> : <MapPin size={14} />}
    {image && (
      <img
        src={image}
        alt=""
        loading="lazy"
        className="absolute inset-0 size-full bg-raised object-cover object-top"
        onError={(event) => {
          event.currentTarget.hidden = true; // fall back to the initials underneath
        }}
      />
    )}
  </span>
);

export const TopEntitiesPanel = ({
  themeCategory,
  className,
}: {
  themeCategory: string | null;
  className?: string;
}) => {
  const { dateRange, dateWindowReady, eventRootCodes } = useStore();
  const geoFilter = useScopedGeo();
  const [tab, setTab] = useState<Tab>('people');

  const { data, isError } = useQuery({
    queryKey: ['top-entities', tab, dateRange, eventRootCodes, geoFilter, themeCategory],
    queryFn: () => FETCHERS[tab](dateRange[0], dateRange[1], eventRootCodes, geoFilter, themeCategory, LIMIT),
    enabled: dateWindowReady,
    staleTime: 60_000,
  });

  const entities = useMemo(() => data?.data ?? [], [data]);

  const wikiQueries = useQueries({
    queries: entities.map((item) => ({
      queryKey: ['wiki-summary', item.name],
      queryFn: async (): Promise<WikiSummary> => {
        const page = item.name
          .toLowerCase()
          .split(' ')
          .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
          .join('_');
        const response = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(page)}`);
        return response.ok ? response.json() : null;
      },
      staleTime: 1000 * 60 * 60 * 24,
      retry: false,
    })),
  });

  const items = entities.map((item, index) => {
    const wiki = wikiQueries[index]?.data;
    const name = formatName(item.name);
    return {
      key: item.name,
      label: name,
      value: item.count,
      href: wiki?.content_urls?.desktop?.page,
      leading: <Avatar name={name} tab={tab} image={wiki?.thumbnail?.source} />,
    };
  });

  return (
    <Panel
      title="Mentions"
      className={className}
      actions={<Segmented label="Entity type" value={tab} options={TABS} onChange={setTab} />}
    >
      {isError ? (
        <PanelMessage title="Mentions didn’t load" detail="They will retry on the next refresh." />
      ) : !data ? (
        <SkeletonRows rows={LIMIT} />
      ) : items.length === 0 ? (
        <PanelMessage title="Nothing mentioned in this range" detail="Widen the date range or clear a filter." />
      ) : (
        <BarList color="bg-violet" items={items} unit={tab === 'cities' ? 'events' : 'mentions'} />
      )}
    </Panel>
  );
};
