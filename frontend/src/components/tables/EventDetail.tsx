import type { ReactNode } from 'react';
import { useMutation } from '@tanstack/react-query';
import { ArrowUpRight, Sparkles } from 'lucide-react';

import { apiService } from '../../services/api';
import { useStore } from '../../store/useStore';
import { countryLabel, useCountries } from '../../hooks/useCountries';
import { QUAD_CLASS_LABELS, actorText, cleanGkgTheme } from '../../lib/gdelt-lookups';
import { formatName, formatPercent, formatSigned, hostname } from '../../lib/format';
import { goldsteinLabel, signText, toneLabel } from '../../lib/severity';
import type { Event, EventAnalysis } from '../../types';
import { ToneScale } from '../ambient/SentimentPanel';
import { KindMark } from '../ui/KindMark';
import { InfoTip } from '../ui/InfoTip';
import { GLOSSARY } from '../../lib/glossary';
import { PanelSection, Tag } from './PanelSection';

const unique = (items: string[] | undefined, limit: number) =>
  Array.isArray(items) ? [...new Set(items)].slice(0, limit) : [];

const Fact = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="flex items-baseline justify-between gap-6 py-1.5 text-ui">
    <dt className="shrink-0 text-ink-2">{label}</dt>
    <dd className="min-w-0 text-right text-ink">{children}</dd>
  </div>
);

export const EventDetail = ({ event }: { event: Event }) => {
  const { currentAnalysis } = useStore();
  const quad = event.quad_class != null ? QUAD_CLASS_LABELS[event.quad_class] : undefined;
  const goldstein = event.goldstein_scale ?? 0;
  const actors = [
    actorText(event.actor1_country_code, event.actor1_type_code, event.actor1_type),
    actorText(event.actor2_country_code, event.actor2_type_code, event.actor2_type),
  ];
  const themes = unique(event.themes, 6);
  const persons = unique(event.persons, 5);
  const organizations = unique(event.organizations, 5);
  const hasContext = themes.length + persons.length + organizations.length > 0;

  return (
    <>
      <Analysis event={event} />

      <PanelSection title="Impact">
        <div className="flex items-center justify-between gap-3 text-ui">
          <span className="flex items-center gap-0.5 text-ink-2">
            Goldstein score
            <InfoTip label="the Goldstein score">{GLOSSARY.goldstein}</InfoTip>
          </span>
          <span className="tabular-nums">
            <span className="text-base font-semibold text-ink">{formatSigned(goldstein)}</span>
            <span className={`ml-2 ${goldstein >= -2 && goldstein <= 2 ? 'text-ink-2' : signText(goldstein)}`}>
              {goldsteinLabel(goldstein)}
            </span>
          </span>
        </div>
        <ToneScale value={goldstein} limit={10} className="mt-3" />
        <dl className="mt-4">
          {quad && (
            <Fact label="Class">
              <span className="inline-flex items-center gap-2">
                <KindMark kind={(event.quad_class ?? 0) > 2 ? 'conflict' : 'cooperative'} />
                {quad.label}
              </span>
            </Fact>
          )}
          <Fact label="Tone of coverage">
            {event.avg_tone != null ? (
              <span className="tabular-nums">
                {formatSigned(event.avg_tone)} <span className="ml-1 text-ink-3">{toneLabel(event.avg_tone)}</span>
              </span>
            ) : (
              '–'
            )}
          </Fact>
          {currentAnalysis && (
            <Fact label="Sentiment of the article">
              <span className={SENTIMENT_TEXT[currentAnalysis.sentiment]}>{currentAnalysis.sentiment}</span>
            </Fact>
          )}
          <Fact label="Coverage">
            <span className="tabular-nums">
              {event.num_mentions.toLocaleString()} mentions in {(event.num_sources ?? 0).toLocaleString()} sources
            </span>
          </Fact>
        </dl>
      </PanelSection>

      {currentAnalysis && <AnalysisEntities analysis={currentAnalysis} />}

      <PanelSection title="Details">
        <dl>
          <Fact label="Actor 1">{actors[0] ?? <span className="text-ink-3">Not identified</span>}</Fact>
          <Fact label="Actor 2">{actors[1] ?? <span className="text-ink-3">Not identified</span>}</Fact>
          <Fact label="Coordinates">
            {event.lat && event.lon ? (
              <span className="font-mono text-xs">
                {event.lat.toFixed(4)}, {event.lon.toFixed(4)}
              </span>
            ) : (
              <span className="text-ink-3">Unavailable</span>
            )}
          </Fact>
          <Fact label="Event ID">
            <span className="font-mono text-xs">{event.global_event_id}</span>
          </Fact>
          <Fact label="CAMEO root code">
            <span className="font-mono text-xs">{event.event_root_code ?? '–'}</span>
          </Fact>
        </dl>
      </PanelSection>

      {hasContext && (
        <PanelSection title="Mentioned in the coverage">
          <div className="flex flex-col gap-2.5">
            <TagGroup label="Themes" items={themes.map(cleanGkgTheme)} />
            <TagGroup label="People" items={persons.map(formatName)} />
            <TagGroup label="Organizations" items={organizations.map(formatName)} />
          </div>
        </PanelSection>
      )}
    </>
  );
};

const TagGroup = ({ label, items }: { label: string; items: string[] }) =>
  items.length === 0 ? null : (
    <div className="grid grid-cols-[6.5rem_minmax(0,1fr)] items-baseline">
      <h4 className="text-ui text-ink-2">{label}</h4>
      <div className="flex flex-wrap gap-1.5">
        {items.map((item) => (
          <Tag key={item}>{item}</Tag>
        ))}
      </div>
    </div>
  );

const Analysis = ({ event }: { event: Event }) => {
  const { currentAnalysis, setCurrentAnalysis } = useStore();
  const analyze = useMutation({
    mutationFn: () => apiService.analyzeEvent(event.global_event_id),
    onSuccess: setCurrentAnalysis,
  });

  if (currentAnalysis) return <AnalysisResult analysis={currentAnalysis} />;

  return (
    <PanelSection title="Article summary">
      {analyze.isPending ? (
        <div aria-busy="true">
          <p className="mb-3 text-ui text-ink-2">Reading the article. This can take up to a minute.</p>
          <div className="flex flex-col gap-2">
            <div className="skeleton h-3.5 w-full" />
            <div className="skeleton h-3.5 w-11/12" />
            <div className="skeleton h-3.5 w-3/5" />
          </div>
        </div>
      ) : (
        <>
          <p className="mb-4 max-w-[52ch] text-ui leading-relaxed text-ink-2">
            {analyze.isError
              ? `The article couldn’t be analysed${analyze.error instanceof Error ? ` (${analyze.error.message})` : ''}. Some sites block automated readers.`
              : 'Read the source article with AI to get a short summary, the people and places involved, and any media.'}
          </p>
          <button
            type="button"
            onClick={() => analyze.mutate()}
            className="inline-flex h-9 items-center gap-2 rounded-control bg-accent px-4 text-ui font-semibold text-accent-ink transition-opacity duration-150 hover:opacity-90"
          >
            <Sparkles size={15} />
            {analyze.isError ? 'Try again' : 'Summarize article'}
          </button>
        </>
      )}
    </PanelSection>
  );
};

const AnalysisEntities = ({ analysis }: { analysis: EventAnalysis }) => {
  const { countries } = useCountries();
  // The model returns plain names; show them the way the rest of the app does.
  const withCode = (name: string) => {
    const match = countries.find((c) => c.name.toLowerCase() === name.toLowerCase());
    return match ? countryLabel(match) : name;
  };
  return (
    <PanelSection title="In the article">
      <div className="flex flex-col gap-2.5">
        <TagGroup label="Countries" items={analysis.entities.countries.map(withCode)} />
        <TagGroup label="Organizations" items={analysis.entities.organizations} />
        <TagGroup label="People" items={analysis.entities.persons} />
        <TagGroup label="Themes" items={analysis.themes} />
      </div>
    </PanelSection>
  );
};

const SENTIMENT_TEXT: Record<EventAnalysis['sentiment'], string> = {
  Positive: 'text-good',
  Neutral: 'text-ink',
  Negative: 'text-conflict',
};

const hideOnError = (event: React.SyntheticEvent<HTMLImageElement>) => {
  event.currentTarget.closest('a')?.classList.add('hidden');
};

const AnalysisResult = ({ analysis }: { analysis: EventAnalysis }) => {
  const images = (analysis.images ?? []).slice(0, 4);
  const embeds = (analysis.embeds ?? []).slice(0, 2);

  return (
    <>
      <PanelSection title="Article summary" note={`AI generated, ${formatPercent(analysis.confidence ?? 0, 0)} confidence`}>
        <p className="text-sm leading-relaxed text-pretty text-ink">{analysis.summary}</p>
      </PanelSection>

      {(images.length > 0 || embeds.length > 0) && (
        <PanelSection title="Media from the article">
          {images.length > 0 && (
            <div className="grid grid-cols-3 gap-2">
              {images.map((url, index) => (
                <a
                  key={url}
                  href={url}
                  target="_blank"
                  rel="noreferrer"
                  className={`block overflow-hidden rounded-control bg-raised ${
                    index === 0 ? 'col-span-3 aspect-video' : 'aspect-[4/3]'
                  }`}
                >
                  <img
                    src={url}
                    alt={`Article image ${index + 1}`}
                    loading="lazy"
                    className="size-full object-cover"
                    onError={hideOnError}
                  />
                </a>
              ))}
            </div>
          )}
          {embeds.map((url, index) => (
            <figure key={url} className="mt-3">
              <iframe
                src={url}
                title={`Embedded media ${index + 1}`}
                className="aspect-video w-full rounded-control bg-canvas"
                loading="lazy"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                referrerPolicy="strict-origin-when-cross-origin"
                sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
                allowFullScreen
              />
              <figcaption className="mt-1.5">
                <a
                  href={url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-ink-2 hover:text-ink"
                >
                  Open on {hostname(url)} <ArrowUpRight size={13} />
                </a>
              </figcaption>
            </figure>
          ))}
        </PanelSection>
      )}
    </>
  );
};
