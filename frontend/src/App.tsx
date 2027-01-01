import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Calendar, ChevronDown, ListFilter, Moon, SlidersHorizontal, Sun, X } from 'lucide-react';

import { DateRangeSlider } from './components/ambient/DateRangeSlider';
import { EventTrendChart } from './components/ambient/EventTrendChart';
import { GeoFilterBar } from './components/ambient/GeoFilterBar';
import { LiveNewsWall } from './components/ambient/LiveNewsWall';
import { SearchableDropdown, type DropdownOption } from './components/ambient/SearchableDropdown';
import { SentimentPanel } from './components/ambient/SentimentPanel';
import { TopEntitiesPanel } from './components/ambient/TopEntitiesPanel';
import { TopSourcesPanel } from './components/ambient/TopSourcesPanel';
import { GlobalEventMap } from './components/map/GlobalEventMap';
import { MinimalEventMap } from './components/map/MinimalEventMap';
import { IntelligencePanel } from './components/tables/IntelligencePanel';
import { SystemControlPanel } from './components/tables/SystemControlPanel';
import { TrendingNewsFeed } from './components/tables/TrendingNewsFeed';
import { Logo } from './components/ui/Logo';
import { CountryName } from './components/ui/CountryName';
import { Segmented } from './components/ui/Segmented';
import { CountryTable } from './components/workspace/CountryTable';
import { Headline } from './components/workspace/Headline';
import { Timeline } from './components/workspace/Timeline';
import { useCountries } from './hooks/useCountries';
import { useDismiss } from './hooks/useDismiss';
import { formatAgo, formatRange } from './lib/format';
import { toIsoDay } from './lib/dateWindow';
import { CATEGORY_ROOT_CODES } from './lib/gdelt-lookups';
import { apiService } from './services/api';
import { useStore } from './store/useStore';

type View = 'overview' | 'map' | 'coverage';
const VIEWS: { value: View; label: string }[] = [
  { value: 'overview', label: 'Overview' },
  { value: 'map', label: 'Map' },
  { value: 'coverage', label: 'Coverage' },
];

const CATEGORIES: DropdownOption[] = [
  { value: 'ALL', label: 'All' },
  { value: 'CONFLICT', label: 'Conflict' },
  { value: 'DIPLOMACY', label: 'Diplomacy' },
  { value: 'COOPERATION', label: 'Cooperation' },
  { value: 'PRESSURE', label: 'Pressure' },
  { value: 'POPULAR', label: 'Popular news' },
];

const THEME_CATEGORIES = [
  { key: 'POLITICS', label: 'Politics' },
  { key: 'ECONOMY', label: 'Economy' },
  { key: 'HEALTH', label: 'Health' },
  { key: 'ENVIRONMENT', label: 'Environment' },
  { key: 'TECHNOLOGY', label: 'Technology' },
  { key: 'ENERGY', label: 'Energy' },
  { key: 'HUMAN_RIGHTS', label: 'Human rights' },
];

function App() {
  const {
    dateRange,
    setDateRange,
    setDateWindowReady,
    setEventRootCodes,
    geoFilter,
    setGeoFilter,
    scope,
    selectedCountry,
    setSelectedEvent,
    isDarkTheme,
    setIsDarkTheme,
  } = useStore();

  // Apply theme to root element whenever it changes
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', isDarkTheme ? 'dark' : 'light');
  }, [isDarkTheme]);
  const [viewMode, setViewMode] = useState<View>('overview');
  const [activeCategory, setActiveCategory] = useState('ALL');
  const [activeThemeCategory, setActiveThemeCategory] = useState<string | null>(null);
  const [showDateSlider, setShowDateSlider] = useState(false);
  const [showSystemPanel, setShowSystemPanel] = useState(false);
  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const hasAlignedDateWindow = useRef(false);
  const { nameOf } = useCountries();
  const datePopoverRef = useRef<HTMLDivElement>(null);
  const systemPanelRef = useRef<HTMLDivElement>(null);
  useDismiss(datePopoverRef, showDateSlider, () => setShowDateSlider(false));
  useDismiss(systemPanelRef, showSystemPanel, () => setShowSystemPanel(false));

  const healthQuery = useQuery({
    queryKey: ['health'],
    queryFn: apiService.getHealth,
    refetchInterval: 60000,
  });

  const themeCategoriesQuery = useQuery({
    queryKey: ['theme-categories'],
    queryFn: () => apiService.getThemeCategories(),
    staleTime: 1000 * 60 * 30,
    retry: 1,
  });

  useEffect(() => {
    if (hasAlignedDateWindow.current) return;

    if (healthQuery.isError) {
      hasAlignedDateWindow.current = true;
      setDateWindowReady(true);
      return;
    }

    const lastUpdatedAt = healthQuery.data?.hot_tier.last_updated_at;
    if (!lastUpdatedAt) {
      if (healthQuery.isSuccess) {
        hasAlignedDateWindow.current = true;
        setDateWindowReady(true);
      }
      return;
    }

    const hotTierLastDate = new Date(lastUpdatedAt);
    if (Number.isNaN(hotTierLastDate.getTime())) {
      hasAlignedDateWindow.current = true;
      setDateWindowReady(true);
      return;
    }

    const currentEnd = new Date(`${dateRange[1]}T00:00:00`);
    const hotTierEnd = new Date(
      hotTierLastDate.getFullYear(),
      hotTierLastDate.getMonth(),
      hotTierLastDate.getDate()
    );

    // If selected window is ahead of available local data, shift it back.
    if (currentEnd > hotTierEnd) {
      const alignedEnd = hotTierEnd;
      const alignedStart = new Date(alignedEnd);
      alignedStart.setDate(alignedEnd.getDate() - 6);
      setDateRange([toIsoDay(alignedStart), toIsoDay(alignedEnd)]);
    }

    hasAlignedDateWindow.current = true;
    setDateWindowReady(true);
  }, [
    dateRange,
    healthQuery.data?.hot_tier.last_updated_at,
    healthQuery.isError,
    healthQuery.isSuccess,
    setDateRange,
    setDateWindowReady,
  ]);

  const themeOptions = useMemo<DropdownOption[]>(() => {
    const counts = themeCategoriesQuery.data?.data ?? {};
    return [
      { value: null, label: 'All themes' },
      ...THEME_CATEGORIES.map((theme) => ({ value: theme.key, label: theme.label, count: counts[theme.key] })),
    ];
  }, [themeCategoriesQuery.data]);

  const selectCategory = (value: string | null) => {
    const next = value ?? 'ALL';
    setActiveCategory(next);
    setEventRootCodes(CATEGORY_ROOT_CODES[next] ?? null);
    // "Popular news" is served as a theme, so it borrows the theme slot.
    if (next === 'POPULAR') setActiveThemeCategory('POPULAR_NEWS');
    else if (activeThemeCategory === 'POPULAR_NEWS') setActiveThemeCategory(null);
  };

  const activeFilterCount = [
    activeCategory !== 'ALL',
    activeThemeCategory !== null && activeCategory !== 'POPULAR',
    geoFilter.countryCode ?? scope,
    geoFilter.stateName,
    geoFilter.cityName,
  ].filter(Boolean).length;
  const isFiltered = activeFilterCount > 0;
  const clearFilters = () => {
    setActiveCategory('ALL');
    setEventRootCodes(null);
    setActiveThemeCategory(null);
    setGeoFilter({ countryCode: null, stateName: null, cityName: null });
    if (scope) setSelectedEvent(null);
  };

  const categoryLabel = CATEGORIES.find((category) => category.value === activeCategory)?.label ?? 'All';
  const lastSync = healthQuery.data?.hot_tier.last_updated_at;

  return (
    <div className="flex h-dvh w-screen flex-col overflow-hidden bg-canvas text-ink">
      <header className="relative z-50 flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 bg-brand-bar px-4 py-2 sm:px-5">
        <div className="on-brand flex items-center gap-2 text-ink">
          <Logo className="size-6.5" />
          <h1 className="mr-1 text-base font-semibold tracking-[-0.01em] max-[430px]:sr-only">GNIEM</h1>
        </div>

        <Segmented label="View" value={viewMode} onChange={setViewMode} options={VIEWS} className="on-brand" />

        <span className="on-brand h-5 w-px bg-edge max-xl:hidden" />
        <div className="relative shrink-0 max-sm:order-1" ref={datePopoverRef}>
          <button
            type="button"
            onClick={() => setShowDateSlider((open) => !open)}
            aria-expanded={showDateSlider}
            aria-haspopup="dialog"
            className="on-brand control"
          >
            <Calendar size={14} className="text-ink-3" />
            <span className="text-ink tabular-nums">{formatRange(dateRange[0], dateRange[1])}</span>
            <ChevronDown size={14} className="-mr-1 text-ink-3" />
          </button>
          {showDateSlider && (
            <div
              role="dialog"
              aria-label="Date range"
              className="absolute top-full left-0 z-50 mt-1.5 w-[min(26rem,calc(100vw-2rem))] animate-pop rounded-panel border border-line-strong bg-panel shadow-pop"
            >
              <DateRangeSlider />
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={() => setShowMobileFilters((open) => !open)}
          aria-expanded={showMobileFilters}
          aria-label="Filters"
          className="on-brand control max-sm:order-1 max-sm:flex-1 max-sm:justify-center xl:hidden"
        >
          <ListFilter size={14} className="text-ink-3" />
          Filters
          {activeFilterCount > 0 && (
            <span className="rounded-full bg-accent px-1.5 text-xs font-semibold text-accent-ink">{activeFilterCount}</span>
          )}
        </button>

        <div
          className={`${showMobileFilters ? 'flex' : 'hidden'} order-2 flex-wrap items-center gap-2 max-xl:basis-full xl:order-none xl:flex`}
        >
          <SearchableDropdown
            title="Category"
            value={activeCategory}
            defaultValue="ALL"
            options={CATEGORIES}
            placeholder="All"
            onChange={selectCategory}
          />
          <SearchableDropdown
            title="Theme"
            value={activeThemeCategory}
            options={themeOptions}
            placeholder="All"
            onChange={setActiveThemeCategory}
          />
          <GeoFilterBar />
          {isFiltered && (
            <button
              type="button"
              onClick={clearFilters}
              aria-label="Clear filters"
              className="on-brand inline-flex h-8 shrink-0 items-center gap-1.5 rounded-control px-2 text-ui whitespace-nowrap text-ink-2 hover:text-ink pointer-coarse:h-11"
            >
              <X size={14} />
              Clear
            </button>
          )}
        </div>

        <div className="on-brand -mr-2 ml-auto flex items-center gap-1">
          <span className="mr-2 flex items-center gap-2 text-xs whitespace-nowrap text-ink-3 max-sm:hidden">
            <span className={`size-1.5 rounded-full ${healthQuery.isError ? 'bg-conflict' : 'bg-good'}`} />
            {healthQuery.isError ? 'Offline' : lastSync ? `Synced ${formatAgo(lastSync)}` : 'Connecting'}
          </span>
          <button
            type="button"
            onClick={() => setIsDarkTheme(!isDarkTheme)}
            className="icon-button"
            aria-label={isDarkTheme ? 'Switch to light theme' : 'Switch to dark theme'}
            title={isDarkTheme ? 'Light theme' : 'Dark theme'}
          >
            {isDarkTheme ? <Sun size={16} /> : <Moon size={16} />}
          </button>
          <button
            type="button"
            onClick={() => setShowSystemPanel(true)}
            className="icon-button"
            aria-label="System settings"
            title="System"
          >
            <SlidersHorizontal size={16} />
          </button>
        </div>
      </header>

      {/* One screen: panes share hairlines and scroll on their own. Phones get a single page. */}
      <div className="relative flex min-h-0 flex-1">
        <main className="flex min-w-0 flex-1 flex-col">
          {viewMode === 'overview' ? (
            <div className="flex min-h-0 flex-1 flex-col gap-px overflow-y-auto bg-line max-lg:*:shrink-0">
              <Headline
                themeCategory={activeThemeCategory}
                filterLabel={
                  activeCategory !== 'ALL' ? categoryLabel.toLowerCase() : activeThemeCategory ? 'matching' : undefined
                }
              />
              <CountryTable className="lg:hidden" />
              <MinimalEventMap themeCategory={activeThemeCategory} className="hidden min-h-64 flex-[1.15] lg:block 2xl:flex-[1.7]" />
              <Timeline themeCategory={activeThemeCategory} className="shrink-0" />
              <TrendingNewsFeed
                category={activeCategory}
                title={activeCategory === 'ALL' ? 'Events' : `${categoryLabel} events`}
                themeCategory={activeThemeCategory}
                className="lg:min-h-60 lg:flex-1"
              />
            </div>
          ) : viewMode === 'map' ? (
            <div className="flex min-h-0 flex-1 flex-col gap-px bg-line">
              <div className="relative min-h-0 flex-1">
                <GlobalEventMap themeCategory={activeThemeCategory} />
              </div>
              <Timeline themeCategory={activeThemeCategory} className="shrink-0" />
            </div>
          ) : (
            <div className="@container flex min-h-0 flex-1 flex-col overflow-y-auto">
              <h2 className="flex min-w-0 shrink-0 items-baseline gap-[0.3em] border-b border-line bg-lead px-4 py-3.5 font-serif text-xl leading-7 font-semibold text-ink sm:px-5">
                <span className="shrink-0">Coverage of</span>
                {scope ? <CountryName display={nameOf(scope)} code={scope} /> : 'the world'}
                <span className="ml-2 shrink-0 font-sans text-ui font-normal text-ink-3 tabular-nums max-sm:hidden">
                  {formatRange(dateRange[0], dateRange[1])}
                </span>
              </h2>
              <div className="grid flex-1 grid-cols-1 gap-px bg-line [--radius-panel:0px] *:border-0 @4xl:grid-cols-12 @4xl:grid-rows-[minmax(17rem,1fr)_auto]">
                <EventTrendChart themeCategory={activeThemeCategory} className="@4xl:col-span-8" />
                <SentimentPanel themeCategory={activeThemeCategory} className="@4xl:col-span-4" />
                <TopEntitiesPanel themeCategory={activeThemeCategory} className="@4xl:col-span-4" />
                <TopSourcesPanel themeCategory={activeThemeCategory} className="@4xl:col-span-4" />
                <LiveNewsWall className="@4xl:col-span-4" />
              </div>
            </div>
          )}
        </main>

        {/* The rail: the country table, or whatever was opened from it. */}
        <div className="flex shrink-0 flex-col border-line max-lg:contents lg:w-96 lg:border-l xl:w-120">
          <CountryTable className={selectedCountry ? 'hidden' : 'flex-1 max-lg:hidden'} />
          <IntelligencePanel />
        </div>
      </div>

      {showSystemPanel && (
        <div className="fixed inset-0 z-[60] bg-black/40">
          <div
            ref={systemPanelRef}
            role="dialog"
            aria-modal="true"
            aria-label="System"
            className="absolute inset-y-0 right-0 flex w-full animate-drawer sm:w-96 xl:w-120 flex-col border-l border-line bg-panel shadow-pop"
          >
            <div className="flex h-14 shrink-0 items-center justify-between border-b border-line pr-3 pl-5">
              <h2 className="text-base font-semibold">System</h2>
              <button
                type="button"
                autoFocus
                onClick={() => setShowSystemPanel(false)}
                className="icon-button"
                aria-label="Close system panel"
              >
                <X size={18} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">
              <SystemControlPanel />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
