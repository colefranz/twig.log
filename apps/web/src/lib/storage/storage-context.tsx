'use client';

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { Snapshot } from '@/core/snapshot';
import { hydrateGeminiApiKey, refreshGeminiApiKey } from '@/lib/ai/api-key';
import {
  createIndexedDbRuntime,
  type IndexedDbRuntime,
} from './indexed-db/indexed-db-storage-adapter';
import type { StorageAdapter } from './storage-adapter';

export type StorageState =
  | { readonly status: 'loading' }
  | { readonly status: 'ready'; readonly runtime: IndexedDbRuntime }
  | { readonly status: 'error'; readonly message: string };

const StorageStateContext = createContext<StorageState | null>(null);
const StorageAdapterContext = createContext<StorageAdapter | null>(null);
const SnapshotContext = createContext<Snapshot | null>(null);

export function StorageProvider({
  children,
  runtime,
}: {
  children: ReactNode;
  runtime?: IndexedDbRuntime;
}) {
  const queryClient = useQueryClient();
  const [system] = useState(() => runtime ?? createIndexedDbRuntime());
  const state = useMemo<StorageState>(
    () => ({ status: 'ready', runtime: system }),
    [system],
  );

  useEffect(() => {
    void hydrateGeminiApiKey(system.adapter);
  }, [system.adapter]);

  useEffect(() => {
    return system.snapshot.subscribe(async () => {
      await refreshGeminiApiKey(system.adapter);
      await queryClient.invalidateQueries();
    });
  }, [system.adapter, system.snapshot, queryClient]);

  return (
    <StorageStateContext.Provider value={state}>
      <StorageAdapterContext.Provider value={system.adapter}>
        <SnapshotContext.Provider value={system.snapshot}>
          {children}
        </SnapshotContext.Provider>
      </StorageAdapterContext.Provider>
    </StorageStateContext.Provider>
  );
}

export function useStorageState(): StorageState {
  const state = useContext(StorageStateContext);
  if (!state) {
    throw new Error('useStorageState must be used within StorageProvider');
  }
  return state;
}

export function useStorageAdapter(): StorageAdapter {
  const adapter = useContext(StorageAdapterContext);
  if (!adapter) {
    throw new Error('useStorageAdapter must be used within StorageProvider');
  }
  return adapter;
}

export function useSnapshot(): Snapshot {
  const snapshot = useContext(SnapshotContext);
  if (!snapshot) {
    throw new Error('useSnapshot must be used within StorageProvider');
  }
  return snapshot;
}
