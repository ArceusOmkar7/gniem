import { useSyncExternalStore } from 'react';

const query = window.matchMedia('(max-width: 639px)');
const subscribe = (onChange: () => void) => {
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
};

/** For the few layouts that need different data on a phone, not just different CSS. */
export const useIsPhone = () => useSyncExternalStore(subscribe, () => query.matches);
