import { useStore } from '../store/useStore';
import { useDateWindow } from './useDateWindow';
import { useUnusualActivity } from './useUnusualActivity';

/** Countries the lists are narrowed to while the unusual filter is on, or null. */
export function useUnusualFilter() {
  const { onlyUnusual, scope, geoFilter } = useStore();
  const { isCurrent } = useDateWindow();
  const { countries } = useUnusualActivity();
  return onlyUnusual && isCurrent && !scope && !geoFilter.countryCode && countries.length > 0 ? countries : null;
}
