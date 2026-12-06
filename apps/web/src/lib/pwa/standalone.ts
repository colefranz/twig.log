'use client';

import { useSyncExternalStore } from 'react';

const DISPLAY_MODE_QUERIES = [
  '(display-mode: standalone)',
  '(display-mode: fullscreen)',
  '(display-mode: minimal-ui)',
] as const;

function isIosStandalone(): boolean {
  return (
    (window.navigator as Navigator & { standalone?: boolean }).standalone ===
    true
  );
}

export function isStandalone(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }

  return (
    isIosStandalone() ||
    DISPLAY_MODE_QUERIES.some((query) => window.matchMedia(query).matches)
  );
}

function subscribe(callback: () => void): () => void {
  const queries = DISPLAY_MODE_QUERIES.map((query) => window.matchMedia(query));

  for (const query of queries) {
    query.addEventListener('change', callback);
  }
  window.addEventListener('appinstalled', callback);

  return () => {
    for (const query of queries) {
      query.removeEventListener('change', callback);
    }
    window.removeEventListener('appinstalled', callback);
  };
}

export function useIsStandalone(): boolean {
  return useSyncExternalStore(subscribe, isStandalone, () => false);
}
