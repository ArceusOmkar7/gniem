import type { ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronDown, RefreshCcw } from 'lucide-react';

import { apiService } from '../../services/api';
import { useStore } from '../../store/useStore';
import { formatAgo, formatDuration, formatRange } from '../../lib/format';

const INTERVALS = [15, 30, 60, 120];

const STATUS: Record<string, { label: string; dot: string }> = {
  healthy: { label: 'Healthy', dot: 'bg-good' },
  degraded: { label: 'Degraded', dot: 'bg-caution' },
  unhealthy: { label: 'Unhealthy', dot: 'bg-conflict' },
  offline: { label: 'Offline', dot: 'bg-conflict' },
  loading: { label: 'Checking', dot: 'bg-neutral' },
};

const Section = ({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) => (
  <section className="border-b border-line px-5 py-5 last:border-b-0">
    <div className="mb-2 flex min-h-8 items-center justify-between">
      <h3 className="text-sm font-semibold text-ink">{title}</h3>
      {aside}
    </div>
    {children}
  </section>
);

const Row = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="flex min-h-10 items-center justify-between gap-4 text-ui">
    <dt className="text-ink-2">{label}</dt>
    <dd className="text-right text-ink tabular-nums">{children}</dd>
  </div>
);

const IntervalSelect = ({ id, value, onChange }: { id: string; value: number; onChange: (v: number) => void }) => (
  <span className="relative inline-flex">
  <select
    id={id}
    value={value}
    onChange={(event) => onChange(Number(event.target.value))}
    className="h-8 appearance-none rounded-control border border-edge bg-panel pr-8 pl-3 text-ui font-medium text-ink transition-colors duration-150 hover:border-ink-3"
  >
    {INTERVALS.map((seconds) => (
      <option key={seconds} value={seconds}>
        {seconds < 60 ? `${seconds} sec` : `${seconds / 60} min`}
      </option>
    ))}
  </select>
  <ChevronDown size={14} className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-ink-3" />
  </span>
);

export const SystemControlPanel = () => {
  const {
    autoRefreshEnabled,
    setAutoRefreshEnabled,
    fetchIntervalSeconds,
    setFetchIntervalSeconds,
    healthPollIntervalSeconds,
    setHealthPollIntervalSeconds,
    dateRange,
    eventRootCodes,
  } = useStore();

  const healthQuery = useQuery({
    queryKey: ['health-status', healthPollIntervalSeconds],
    queryFn: apiService.getHealth,
    refetchInterval: healthPollIntervalSeconds * 1000,
    retry: 1,
  });
  const settingsQuery = useQuery({
    queryKey: ['runtime-settings'],
    queryFn: apiService.getRuntimeSettings,
    staleTime: 1000 * 60 * 5,
    retry: 1,
  });

  const health = healthQuery.data;
  const settings = settingsQuery.data;
  const status = STATUS[healthQuery.isError ? 'offline' : health?.status ?? 'loading'] ?? STATUS.unhealthy;

  return (
    <>
      <Section
        title="Health"
        aside={
          <button type="button" onClick={() => healthQuery.refetch()} className="control" disabled={healthQuery.isFetching}>
            <RefreshCcw size={13} className={healthQuery.isFetching ? 'animate-spin' : ''} />
            Check now
          </button>
        }
      >
        {healthQuery.isError ? (
          <p className="text-ui text-ink-2">
            The backend didn’t respond. Make sure the API is running, then check again.
          </p>
        ) : (
          <dl>
            <Row label="Status">
              <span className="inline-flex items-center gap-2">
                <span className={`size-2 rounded-full ${status.dot}`} />
                {status.label}
              </span>
            </Row>
            <Row label="Last ingest">{health ? formatAgo(health.hot_tier.last_updated_at) : '–'}</Row>
            <Row label="Events stored">{health?.hot_tier.total_rows?.toLocaleString() ?? '–'}</Row>
            <Row label="Recent data (DuckDB)">
              {health ? (health.hot_tier.available ? `Ready, ${health.hot_tier.parquet_files} files` : 'Missing') : '–'}
            </Row>
            <Row label="History (BigQuery)">{health ? (health.bigquery.connected ? 'Connected' : 'Not connected') : '–'}</Row>
            <Row label="Uptime">{health ? formatDuration(health.uptime_seconds) : '–'}</Row>
            <Row label="API version">{health?.version ?? '–'}</Row>
          </dl>
        )}
      </Section>

      <Section title="Refresh">
        <dl>
          <Row label="Refresh the map automatically">
            <button
              type="button"
              role="switch"
              aria-checked={autoRefreshEnabled}
              aria-label="Refresh the map automatically"
              onClick={() => setAutoRefreshEnabled(!autoRefreshEnabled)}
              className={`flex h-5 w-9 items-center rounded-full p-0.5 transition-colors duration-150 ${
                autoRefreshEnabled ? 'bg-accent' : 'bg-line-strong'
              }`}
            >
              <span
                className={`size-4 rounded-full bg-panel transition-transform duration-150 ${
                  autoRefreshEnabled ? 'translate-x-4' : ''
                }`}
              />
            </button>
          </Row>
          <Row label="Map refresh interval">
            <IntervalSelect id="fetch-interval" value={fetchIntervalSeconds} onChange={setFetchIntervalSeconds} />
          </Row>
          <Row label="Health check interval">
            <IntervalSelect id="health-interval" value={healthPollIntervalSeconds} onChange={setHealthPollIntervalSeconds} />
          </Row>
        </dl>
      </Section>

      <details className="group border-b border-line px-5 py-5">
        <summary className="flex min-h-8 list-none items-center justify-between text-sm font-semibold text-ink">
          Server limits
          <ChevronDown size={16} className="text-ink-3 transition-transform duration-150 group-open:rotate-180" />
        </summary>
        {settingsQuery.isError ? (
          <p className="text-ui text-ink-2">The server didn’t return its settings.</p>
        ) : (
          <dl>
            <Row label="Recent data kept for">{settings ? `${settings.hot_tier_cutoff_days} days` : '–'}</Row>
            <Row label="Longest history query">{settings ? `${settings.cold_tier_max_window_days} days` : '–'}</Row>
            <Row label="History queries per month">{settings?.cold_tier_monthly_query_limit.toLocaleString() ?? '–'}</Row>
            <Row label="BigQuery scan cap">
              {settings ? `${Math.round(settings.bq_max_scan_bytes / 1_000_000).toLocaleString()} MB` : '–'}
            </Row>
            <Row label="Default lookback">{settings ? `${settings.default_lookback_days} days` : '–'}</Row>
            <Row label="Default query limit">{settings?.default_query_limit.toLocaleString() ?? '–'}</Row>
            <Row label="New events fetched">{settings ? `Every ${settings.realtime_fetch_interval_minutes} min` : '–'}</Row>
            <Row label="Daily import (UTC)">
              <code className="font-mono text-xs">{settings?.daily_batch_cron_utc ?? '–'}</code>
            </Row>
            <Row label="Nightly models (UTC)">
              <code className="font-mono text-xs">{settings?.nightly_ai_cron_utc ?? '–'}</code>
            </Row>
          </dl>
        )}
      </details>

      <Section title="Current query">
        <dl>
          <Row label="Dates">{formatRange(dateRange[0], dateRange[1])}</Row>
          <Row label="CAMEO root codes">{eventRootCodes?.length ? eventRootCodes.join(', ') : 'All'}</Row>
        </dl>
      </Section>
    </>
  );
};
