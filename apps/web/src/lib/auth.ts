'use client';

import { useSyncExternalStore } from 'react';

const STORAGE_KEY = 'calorie_tracker_user';
const AUTH_EVENT = 'calorie-auth-change';

export function getStoredUser(): string | null {
  if (typeof window === 'undefined') return null;
  const raw = window.localStorage.getItem(STORAGE_KEY)?.trim();
  return raw ? raw : null;
}

export function setStoredUser(name: string): void {
  window.localStorage.setItem(STORAGE_KEY, name.trim());
  window.dispatchEvent(new Event(AUTH_EVENT));
}

export function clearStoredUser(): void {
  window.localStorage.removeItem(STORAGE_KEY);
  window.dispatchEvent(new Event(AUTH_EVENT));
}

function subscribe(callback: () => void): () => void {
  window.addEventListener(AUTH_EVENT, callback);
  window.addEventListener('storage', callback);
  return () => {
    window.removeEventListener(AUTH_EVENT, callback);
    window.removeEventListener('storage', callback);
  };
}

export function useActiveUser(): string | null | undefined {
  return useSyncExternalStore<string | null | undefined>(
    subscribe,
    () => getStoredUser(),
    () => undefined,
  );
}
