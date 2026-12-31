import { MapPinOff } from 'lucide-react';

/** Shown when the build has no Mapbox token. */
export const MapUnavailable = () => (
  <div className="flex size-full flex-col items-center justify-center gap-2 bg-canvas px-6 text-center">
    <MapPinOff size={20} className="mb-1 text-ink-3" />
    <p className="text-sm font-medium text-ink">The map needs a Mapbox token</p>
    <p className="max-w-[46ch] text-ui leading-relaxed text-ink-2">
      Set <code className="font-mono text-xs text-ink">VITE_MAPBOX_ACCESS_TOKEN</code> in{' '}
      <code className="font-mono text-xs text-ink">.env</code>, then restart the frontend. Everything else on the
      dashboard works without it.
    </p>
  </div>
);
