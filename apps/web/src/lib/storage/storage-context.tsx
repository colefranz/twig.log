'use client';

import {
  createContext,
  useContext,
  useEffect,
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
    <StorageAdapterContext.Provider value={system.adapter}>
      <SnapshotContext.Provider value={system.snapshot}>
        {children}
      </SnapshotContext.Provider>
    </StorageAdapterContext.Provider>
  );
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
