'use client';

import { useSyncExternalStore } from 'react';
import type { StorageAdapter } from '@/lib/storage/storage-adapter';

const LEGACY_STORAGE_KEY = 'branz_gemini_api_key';
const API_KEY_EVENT = 'branz-gemini-key-change';

let cachedKey: string | null | undefined;
let hydration: Promise<void> | null = null;

export function getGeminiApiKey(): string | null {
  return cachedKey ?? null;
}

export async function awaitGeminiApiKey(): Promise<string | null> {
  if (hydration) {
    await hydration;
  }
  return getGeminiApiKey();
}

export function hydrateGeminiApiKey(adapter: StorageAdapter): Promise<void> {
  hydration ??= loadGeminiApiKey(adapter);
  return hydration;
}

export function refreshGeminiApiKey(adapter: StorageAdapter): Promise<void> {
  hydration = loadGeminiApiKey(adapter);
  return hydration;
}

async function loadGeminiApiKey(adapter: StorageAdapter): Promise<void> {
  const stored = await adapter.readGeminiApiKey();
  if (stored) {
    setCachedKey(stored);
    return;
  }

  const legacy = readLegacyKey();
  if (legacy) {
    await adapter.writeGeminiApiKey(legacy);
    removeLegacyKey();
    setCachedKey(legacy);
    return;
  }

  setCachedKey(null);
}

export async function setGeminiApiKey(
  adapter: StorageAdapter,
  apiKey: string,
): Promise<void> {
  await persistGeminiApiKey(adapter, apiKey.trim() || null);
}

export async function clearGeminiApiKey(
  adapter: StorageAdapter,
): Promise<void> {
  await persistGeminiApiKey(adapter, null);
}

async function persistGeminiApiKey(
  adapter: StorageAdapter,
  apiKey: string | null,
): Promise<void> {
  const previous = getGeminiApiKey();
  setCachedKey(apiKey);

  try {
    await adapter.writeGeminiApiKey(apiKey);
  } catch (error) {
    setCachedKey(previous);
    throw error;
  }
}

function setCachedKey(apiKey: string | null): void {
  if (cachedKey === apiKey) return;
  cachedKey = apiKey;
  window.dispatchEvent(new Event(API_KEY_EVENT));
}

function readLegacyKey(): string | null {
  if (typeof window === 'undefined') return null;
  const value = window.localStorage.getItem(LEGACY_STORAGE_KEY)?.trim();
  return value ? value : null;
}

function removeLegacyKey(): void {
  window.localStorage.removeItem(LEGACY_STORAGE_KEY);
}

function subscribe(callback: () => void): () => void {
  window.addEventListener(API_KEY_EVENT, callback);
  return () => {
    window.removeEventListener(API_KEY_EVENT, callback);
  };
}

export function useGeminiApiKey(): string | null | undefined {
  return useSyncExternalStore<string | null | undefined>(
    subscribe,
    () => cachedKey,
    () => undefined,
  );
}
