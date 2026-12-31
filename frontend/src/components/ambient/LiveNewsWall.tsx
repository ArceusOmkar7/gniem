import { useMemo, useState } from 'react';
import { ExternalLink, Play } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';

import { useStore } from '../../store/useStore';
import { apiService } from '../../services/api';
import { formatName } from '../../lib/format';
import type { LiveStreamChannel } from '../../types';
import { Panel, PanelMessage, SkeletonRows } from '../ui/Panel';

function embedUrl(channel: LiveStreamChannel): string {
  const params = new URLSearchParams({ autoplay: '1', mute: '1', playsinline: '1', rel: '0', modestbranding: '1' });
  return `${channel.embed_url}?${params}`;
}

const channelUrl = (channel: LiveStreamChannel) => `https://www.youtube.com/channel/${channel.id}/live`;

/**
 * One player and a channel list. Nothing loads or moves until a channel is
 * played, so the dashboard stays still while it is being read.
 */
export const LiveNewsWall = ({ className }: { className?: string }) => {
  const { geoFilter } = useStore();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const liveQuery = useQuery({
    queryKey: ['live-streams', geoFilter.countryCode],
    queryFn: () => apiService.getLiveStreams(geoFilter.countryCode),
    staleTime: 1000 * 60 * 5,
    refetchOnWindowFocus: false,
  });

  const channels = useMemo(() => liveQuery.data?.channels ?? [], [liveQuery.data]);
  const current = channels.find((c) => c.id === selectedId) ?? channels.find((c) => c.embed_url) ?? channels[0];
  const region = liveQuery.data?.label ? formatName(liveQuery.data.label.toLowerCase()) : undefined;

  const checkAgain = async (channel: LiveStreamChannel) => {
    setRefreshing(true);
    try {
      await apiService.refreshLiveStream(channel.id);
      await liveQuery.refetch();
    } catch {
      // The unavailable state stays on screen, which is the right answer here.
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <Panel title="Live news" note={region} className={className}>
      {liveQuery.isLoading ? (
        <SkeletonRows rows={1} className="h-72" />
      ) : liveQuery.isError || !current ? (
        <PanelMessage title="Live channels didn’t load" detail="Reload the page to try again." />
      ) : (
        <div className="grid flex-1 gap-4 px-5 pt-1 pb-5 @3xl:grid-cols-[minmax(0,27rem)_minmax(0,1fr)]">
          <div className="relative aspect-video overflow-hidden rounded-control bg-well">
            {!current.embed_url ? (
              <PanelMessage
                title={`${current.name} isn’t live right now`}
                detail="Pick another channel, or check whether the stream is back."
                action={
                  <button type="button" className="control" disabled={refreshing} onClick={() => checkAgain(current)}>
                    {refreshing ? 'Checking' : 'Check again'}
                  </button>
                }
              />
            ) : playing ? (
              <iframe
                key={current.id}
                src={embedUrl(current)}
                title={`${current.name} live stream`}
                className="size-full"
                allow="autoplay; encrypted-media; picture-in-picture"
                referrerPolicy="strict-origin-when-cross-origin"
                sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
                allowFullScreen
              />
            ) : (
              <button
                type="button"
                onClick={() => setPlaying(true)}
                className="group absolute inset-0 flex flex-col items-center justify-center gap-3"
              >
                {current.video_id && (
                  <img
                    key={current.video_id}
                    src={`https://i.ytimg.com/vi/${current.video_id}/hqdefault.jpg`}
                    alt=""
                    // Slightly over-scaled: many channel posters carry a printed frame.
                    className="absolute inset-0 size-full scale-108 object-cover saturate-50"
                    onError={(event) => {
                      event.currentTarget.hidden = true;
                    }}
                  />
                )}
                {/* Dark in both themes, because it sits on a photo. */}
                <span className="absolute inset-0 bg-[#101316]/65 transition-colors duration-200 group-hover:bg-[#101316]/55" />
                <span className="relative flex size-12 items-center justify-center rounded-full bg-white text-[#101316] transition-transform duration-200 ease-out group-hover:scale-105">
                  <Play size={20} className="ml-0.5" fill="currentColor" />
                </span>
                <span className="relative text-ui font-medium text-white">Watch {current.name}</span>
              </button>
            )}
          </div>

          <ul className="flex flex-col gap-0.5">
            {channels.map((channel, index) => {
              const active = channel.id === current.id;
              return (
                <li key={`${channel.id}-${index}`} data-selected={active} className="row relative flex h-11 items-center pr-1.5">
                  <button
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelectedId(channel.id)}
                    className={`flex h-full min-w-0 flex-1 items-center gap-3 px-3 text-left text-ui before:absolute before:inset-0 ${
                      active ? 'font-medium text-ink' : 'text-ink-2 hover:text-ink'
                    }`}
                  >
                    <span
                      className={`size-2 shrink-0 rounded-full ${channel.embed_url ? 'bg-accent' : 'border border-line-strong'}`}
                    />
                    <span className="min-w-0 flex-1 truncate">{channel.name}</span>
                    <span className="text-xs font-normal text-ink-3">{channel.embed_url ? 'Live' : 'Off air'}</span>
                  </button>
                  <a
                    href={channelUrl(channel)}
                    target="_blank"
                    rel="noreferrer"
                    className="icon-button relative"
                    aria-label={`Open ${channel.name} on YouTube`}
                    title="Open on YouTube"
                  >
                    <ExternalLink size={14} />
                  </a>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </Panel>
  );
};
