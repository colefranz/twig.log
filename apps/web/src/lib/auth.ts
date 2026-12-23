'use client';

import { useSyncExternalStore } from 'react';
import { browserIdentity } from '../core/identity/browser';

export function getStoredUser(): string | null {
  return browserIdentity.activePersonName();
}

export function setStoredUser(name: string): void {
  browserIdentity.select(name);
}

export function clearStoredUser(): void {
  browserIdentity.signOut();
}

export function useActiveUser(): string | null | undefined {
  return useSyncExternalStore<string | null | undefined>(
    browserIdentity.subscribe,
    browserIdentity.activePersonName,
    () => undefined,
  );
}
