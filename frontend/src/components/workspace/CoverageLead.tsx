/** Opens the Coverage view the way the overview opens: with what stands out. */
import { useCoverageChange, useTopEntities, useTopSources } from '../../hooks/useCoverage';
import { useCountries } from '../../hooks/useCountries';
import { useStore } from '../../store/useStore';
import { formatName } from '../../lib/format';

/** Smaller moves are noise, not news. */
const NOTABLE_RISE = 0.2;

export const CoverageLead = ({ themeCategory }: { themeCategory: string | null }) => {
  const { scope } = useStore();
  const { nameOf } = useCountries();
  const people = useTopEntities('people', themeCategory).data?.data ?? [];
  const changeOf = useCoverageChange('people', themeCategory);
  const source = useTopSources(themeCategory).data?.data?.[0];
  const person = people[0];
  const riser = people
    .map((item) => ({ name: item.name, change: changeOf(item.name, item.count) ?? 0 }))
    .sort((a, b) => b.change - a.change)[0];
  const place = scope ? `coverage of ${nameOf(scope)}` : 'world coverage';

  return (
    <p className="shrink-0 border-b border-line bg-lead px-4 py-4 font-serif text-[1.1875rem] leading-[1.6875rem] text-pretty text-ink-2 sm:px-5">
      {person && source ? (
        <>
          <b className="font-semibold text-ink">{formatName(person.name)}</b> is the most mentioned person in {place}, with{' '}
          <span className="text-ink">{person.count.toLocaleString()}</span> mentions.{' '}
          {riser && riser.change >= NOTABLE_RISE ? (
            <>
              <b className="font-semibold text-ink">{formatName(riser.name)}</b> rose most, up{' '}
              <span className="text-ink">{Math.round(riser.change * 100)}%</span>.
            </>
          ) : (
            <>
              <b className="font-semibold text-ink">{source.name}</b> reported the most events,{' '}
              <span className="text-ink">{source.count.toLocaleString()}</span>.
            </>
          )}
        </>
      ) : (
        <span className="first-letter:uppercase">{place}</span>
      )}
    </p>
  );
};
