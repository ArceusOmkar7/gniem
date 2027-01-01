import { create } from 'zustand';
import type { ViewState, Event, EventAnalysis } from '../types';

interface DashboardState {
  // Map State
  viewState: ViewState;
  setViewState: (viewState: ViewState) => void;

  // Selection State
  selectedEventId: number | null;
  selectedEvent: Event | null;
  setSelectedEvent: (event: Event | null) => void;
  /** The list an event was opened from, for stepping through it. */
  eventQueue: Event[];
  setEventQueue: (events: Event[]) => void;
  selectedCountry: string | null;
  setSelectedCountry: (countryCode: string | null) => void;
  /** Country the lists are narrowed to. Survives opening one of its events. */
  scope: string | null;
  /** Country under the pointer in the table, echoed on the map. */
  hoveredCountry: string | null;
  setHoveredCountry: (countryCode: string | null) => void;
  /** Shows only countries with unusual activity, in the table and on the maps. */
  onlyUnusual: boolean;
  setOnlyUnusual: (onlyUnusual: boolean) => void;

  // Analysis State
  currentAnalysis: EventAnalysis | null;
  setCurrentAnalysis: (analysis: EventAnalysis | null) => void;
  isAnalyzing: boolean;
  setIsAnalyzing: (isAnalyzing: boolean) => void;

  // Filter State
  dateRange: [string, string];
  setDateRange: (range: [string, string]) => void;
  dateWindowReady: boolean;
  setDateWindowReady: (ready: boolean) => void;
  eventRootCodes: string[] | null;
  setEventRootCodes: (codes: string[] | null) => void;
  geoFilter: { countryCode: string | null; stateName: string | null; cityName: string | null };
  setGeoFilter: (filter: { countryCode: string | null; stateName: string | null; cityName: string | null }) => void;

  // Runtime UI Settings
  autoRefreshEnabled: boolean;
  setAutoRefreshEnabled: (enabled: boolean) => void;
  fetchIntervalSeconds: number;
  setFetchIntervalSeconds: (seconds: number) => void;
  healthPollIntervalSeconds: number;
  setHealthPollIntervalSeconds: (seconds: number) => void;

  // UI State
  mapMode: 'heatmap' | 'clusters';
  setMapMode: (mode: 'heatmap' | 'clusters') => void;

  // Theme
  isDarkTheme: boolean;
  setIsDarkTheme: (v: boolean) => void;
}

const getWeekStart = () => {
  const d = new Date();
  d.setDate(d.getDate() - 6); // seven days including today
  return d.toISOString().split('T')[0];
};

const getToday = () => {
  return new Date().toISOString().split('T')[0];
};

/** Where the full map starts. It frames the world itself while this is untouched. */
export const INITIAL_VIEW: ViewState = { longitude: 15, latitude: 22, zoom: 1.2, pitch: 0, bearing: 0 };

export const useStore = create<DashboardState>((set) => ({
  // Defaults
  viewState: INITIAL_VIEW,
  setViewState: (viewState) => set({ viewState }),
  
  selectedEventId: null,
  selectedEvent: null,
  eventQueue: [],
  setEventQueue: (eventQueue) => set({ eventQueue }),
  scope: null,
  hoveredCountry: null,
  setHoveredCountry: (hoveredCountry) => set({ hoveredCountry }),
  onlyUnusual: false,
  setOnlyUnusual: (onlyUnusual) => set({ onlyUnusual }),
  setSelectedEvent: (event) => set({ 
    ...(event ? {} : { scope: null }),
    selectedEvent: event, 
    selectedEventId: event?.global_event_id || null,
    currentAnalysis: null,
    selectedCountry: event?.action_geo_country_code || null
  }),
  selectedCountry: null,
  setSelectedCountry: (countryCode) => set({ 
    selectedCountry: countryCode,
    scope: countryCode,
    selectedEvent: null,
    selectedEventId: null,
    currentAnalysis: null
  }),
  
  currentAnalysis: null,
  setCurrentAnalysis: (currentAnalysis) => set({ currentAnalysis }),
  isAnalyzing: false,
  setIsAnalyzing: (isAnalyzing) => set({ isAnalyzing }),
  
  dateRange: [getWeekStart(), getToday()],
  setDateRange: (dateRange) => set({ dateRange }),
  dateWindowReady: false,
  setDateWindowReady: (dateWindowReady) => set({ dateWindowReady }),
  eventRootCodes: null,
  setEventRootCodes: (eventRootCodes) => set({ eventRootCodes }),
  geoFilter: { countryCode: null, stateName: null, cityName: null },
  setGeoFilter: (geoFilter) => set({ geoFilter }),

  autoRefreshEnabled: true,
  setAutoRefreshEnabled: (autoRefreshEnabled) => set({ autoRefreshEnabled }),
  fetchIntervalSeconds: 30,
  setFetchIntervalSeconds: (fetchIntervalSeconds) =>
    set({ fetchIntervalSeconds: Math.max(5, Math.min(fetchIntervalSeconds, 300)) }),
  healthPollIntervalSeconds: 60,
  setHealthPollIntervalSeconds: (healthPollIntervalSeconds) =>
    set({ healthPollIntervalSeconds: Math.max(10, Math.min(healthPollIntervalSeconds, 300)) }),

  mapMode: 'clusters',
  setMapMode: (mapMode) => set({ mapMode }),

  isDarkTheme: true,
  setIsDarkTheme: (isDarkTheme) => set({ isDarkTheme }),
}));
