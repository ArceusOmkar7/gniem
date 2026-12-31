import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Calendar, ChevronDown, LayoutDashboard, ListFilter, Map as MapIcon, Moon, SlidersHorizontal, Sun, X } from 'lucide-react';

import { DateRangeSlider } from './components/ambient/DateRangeSlider';
import { EventTrendChart } from './components/ambient/EventTrendChart';
import { GeoFilterBar } from './components/ambient/GeoFilterBar';
import { GlobalStatsTicker } from './components/ambient/GlobalStatsTicker';
import { KpiStrip } from './components/ambient/KpiStrip';
import { LiveNewsWall } from './components/ambient/LiveNewsWall';
import { SearchableDropdown, type DropdownOption } from './components/ambient/SearchableDropdown';
import { SentimentPanel } from './components/ambient/SentimentPanel';
import { SpikeAlertsCard } from './components/ambient/SpikeAlertsCard';
import { TopEntitiesPanel } from './components/ambient/TopEntitiesPanel';
import { TopSourcesPanel } from './components/ambient/TopSourcesPanel';
import { TopThreatCard } from './components/ambient/TopThreatCard';
import { GlobalEventMap } from './components/map/GlobalEventMap';
import { MinimalEventMap } from './components/map/MinimalEventMap';
import { IntelligencePanel } from './components/tables/IntelligencePanel';
import { SystemControlPanel } from './components/tables/SystemControlPanel';
import { TrendingNewsFeed } from './components/tables/TrendingNewsFeed';
import { Logo } from './components/ui/Logo';
import { Segmented } from './components/ui/Segmented';
import { useDismiss } from './hooks/useDismiss';
import { formatAgo, formatRange } from './lib/format';
import { CATEGORY_ROOT_CODES } from './lib/gdelt-lookups';
import { apiService } from './services/api';
import { useStore } from './store/useStore';

function toIsoDateLocal(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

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
    isDarkTheme,
    setIsDarkTheme,
  } = useStore();

  // Apply theme to root element whenever it changes
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', isDarkTheme ? 'dark' : 'light');
  }, [isDarkTheme]);
  const [viewMode, setViewMode] = useState<'dashboard' | 'map'>('dashboard');
  const [activeCategory, setActiveCategory] = useState('ALL');
  const [activeThemeCategory, setActiveThemeCategory] = useState<string | null>(null);
  const [showDateSlider, setShowDateSlider] = useState(false);
  const [showSystemPanel, setShowSystemPanel] = useState(false);
  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const hasAlignedDateWindow = useRef(false);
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
      setDateRange([toIsoDateLocal(alignedStart), toIsoDateLocal(alignedEnd)]);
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
    geoFilter.countryCode,
    geoFilter.stateName,
    geoFilter.cityName,
  ].filter(Boolean).length;
  const isFiltered = activeFilterCount > 0;
  const clearFilters = () => {
    setActiveCategory('ALL');
    setEventRootCodes(null);
    setActiveThemeCategory(null);
    setGeoFilter({ countryCode: null, stateName: null, cityName: null });
  };

  const categoryLabel = CATEGORIES.find((category) => category.value === activeCategory)?.label ?? 'All';
  const lastSync = healthQuery.data?.hot_tier.last_updated_at;

  return (
    <div className="flex h-dvh w-screen flex-col overflow-hidden bg-canvas text-ink">
      <header className="relative z-50 shrink-0 border-b border-line bg-panel">
        <div className="brand-bar bg-panel text-ink">
        <div className="flex h-14 items-center gap-3 px-4 sm:gap-4 sm:px-5">
          <div className="flex items-center gap-2">
            <Logo className="size-6.5" />
            <h1 className="text-base font-semibold tracking-[-0.01em] max-[430px]:sr-only">GNIEM</h1>
          </div>

          <Segmented
            label="View"
            value={viewMode}
            onChange={setViewMode}
            options={[
              { value: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard size={14} /> },
              { value: 'map', label: 'Map', icon: <MapIcon size={14} /> },
            ]}
          />

          <div className="-mr-2 ml-auto flex items-center gap-1">
            <span className="flex items-center gap-2 text-xs whitespace-nowrap text-ink-3 max-sm:gap-1.5 sm:mr-2">
              <span className={`size-1.5 rounded-full ${healthQuery.isError ? 'bg-conflict' : 'bg-good'}`} />
              {healthQuery.isError ? (
                'Offline'
              ) : lastSync ? (
                <span>
                  <span className="max-sm:hidden">Synced </span>
                  {formatAgo(lastSync)}
                </span>
              ) : (
                'Connecting'
              )}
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
        </div>

        </div>

        <div className="flex flex-wrap items-center gap-2 px-4 py-2 sm:px-5">
          <div className="relative shrink-0" ref={datePopoverRef}>
            <button
              type="button"
              onClick={() => setShowDateSlider((open) => !open)}
              aria-expanded={showDateSlider}
              aria-haspopup="dialog"
              className="control"
            >
              <Calendar size={14} className="text-ink-3" />
              <span className="text-ink tabular-nums">{formatRange(dateRange[0], dateRange[1])}</span>
              <ChevronDown size={14} className="-mr-1 text-ink-3" />
            </button>
            {showDateSlider && (
              <div
                role="dialog"
                aria-label="Date range"
                className="fixed left-4 z-50 mt-1.5 w-[min(32rem,calc(100vw-2rem))] sm:left-5 animate-pop rounded-panel border border-line-strong bg-panel shadow-pop"
              >
                <DateRangeSlider />
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowMobileFilters((open) => !open)}
            aria-expanded={showMobileFilters}
            className="control sm:hidden"
          >
            <ListFilter size={14} className="text-ink-3" />
            Filters
            {activeFilterCount > 0 && (
              <span className="rounded-full bg-accent px-1.5 text-xs font-semibold text-accent-ink">{activeFilterCount}</span>
            )}
          </button>

          <div className={`${showMobileFilters ? 'flex' : 'hidden'} flex-wrap items-center gap-2 max-sm:basis-full sm:contents`}>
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
            placeholder="All themes"
            onChange={setActiveThemeCategory}
          />
          <GeoFilterBar />

          {isFiltered && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-control px-2 text-ui whitespace-nowrap text-ink-2 hover:text-ink pointer-coarse:h-11"
            >
              <X size={14} />
              Clear filters
            </button>
          )}
          </div>
        </div>
      </header>

      <div className="relative flex min-h-0 flex-1">
        <main className="flex min-w-0 flex-1 flex-col">
          {viewMode === 'dashboard' ? (
            <div className="flex-1 overflow-y-auto p-4 sm:p-5">
              {/* Column count follows the space left beside the side panel, not the window. */}
              <div className="@container mx-auto max-w-[115rem]">
                <div className="grid grid-cols-1 gap-4 @4xl:grid-cols-12">
                  <div className="@container @4xl:col-span-12">
                    <KpiStrip themeCategory={activeThemeCategory} />
                  </div>

                  <MinimalEventMap
                    themeCategory={activeThemeCategory}
                    onExpand={() => setViewMode('map')}
                    className="h-88 @4xl:col-span-8 @4xl:h-[27.5rem]"
                  />
                  <TopThreatCard className="@4xl:col-span-4 @4xl:h-[27.5rem]" />

                  <div className="min-w-0 @4xl:col-span-8">
                    <TrendingNewsFeed
                      category={activeCategory}
                      title={activeCategory === 'ALL' ? 'Recent events' : `${categoryLabel} events`}
                      themeCategory={activeThemeCategory}
                    />
                  </div>
                  <SpikeAlertsCard className="@4xl:col-span-4" />

                  <EventTrendChart themeCategory={activeThemeCategory} className="@4xl:col-span-8" />
                  <SentimentPanel themeCategory={activeThemeCategory} className="@4xl:col-span-4" />

                  <TopEntitiesPanel themeCategory={activeThemeCategory} className="@4xl:col-span-6" />
                  <TopSourcesPanel themeCategory={activeThemeCategory} className="@4xl:col-span-6" />

                  <div className="@container min-w-0 @4xl:col-span-12">
                    <LiveNewsWall />
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <>
              <div className="relative min-h-0 flex-1">
                <GlobalEventMap themeCategory={activeThemeCategory} />
              </div>
              <GlobalStatsTicker themeCategory={activeThemeCategory} />
            </>
          )}
        </main>

        <IntelligencePanel />
      </div>

      {showSystemPanel && (
        <div className="fixed inset-0 z-[60] bg-black/40">
          <div
            ref={systemPanelRef}
            role="dialog"
            aria-modal="true"
            aria-label="System"
            className="absolute inset-y-0 right-0 flex w-full max-w-md animate-drawer flex-col border-l border-line bg-panel shadow-pop"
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
