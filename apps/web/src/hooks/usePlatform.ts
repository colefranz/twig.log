'use client';

import { useSyncExternalStore } from 'react';

export type Platform = 'android' | 'ios' | 'desktop';

const subscribe = () => () => {};

function getPlatform(): Platform {
  const { userAgent, maxTouchPoints } = navigator;
  if (/android/i.test(userAgent)) return 'android';
  if (/iphone|ipad|ipod/i.test(userAgent)) return 'ios';
  if (/macintosh/i.test(userAgent) && maxTouchPoints > 1) return 'ios';
  return 'desktop';
}

export function usePlatform(): Platform {
  return useSyncExternalStore<Platform>(
    subscribe,
    getPlatform,
    () => 'desktop',
  );
}
