'use client';

import { useSyncExternalStore } from 'react';

const STORAGE_KEY = 'branz_gemini_api_key';
const API_KEY_EVENT = 'branz-gemini-key-change';

export function getGeminiApiKey(): string | null {
  if (typeof window === 'undefined') return null;
  const value = window.localStorage.getItem(STORAGE_KEY)?.trim();
  return value ? value : null;
}

export function setGeminiApiKey(apiKey: string): void {
  const value = apiKey.trim();
  if (value) {
    window.localStorage.setItem(STORAGE_KEY, value);
  } else {
    window.localStorage.removeItem(STORAGE_KEY);
  }
  window.dispatchEvent(new Event(API_KEY_EVENT));
}

export function clearGeminiApiKey(): void {
  window.localStorage.removeItem(STORAGE_KEY);
  window.dispatchEvent(new Event(API_KEY_EVENT));
}

function subscribe(callback: () => void): () => void {
  window.addEventListener(API_KEY_EVENT, callback);
  window.addEventListener('storage', callback);
  return () => {
    window.removeEventListener(API_KEY_EVENT, callback);
    window.removeEventListener('storage', callback);
  };
}

export function useGeminiApiKey(): string | null | undefined {
  return useSyncExternalStore<string | null | undefined>(
    subscribe,
    () => getGeminiApiKey(),
    () => undefined,
  );
}
