'use client';

import {
  createContext,
  useContext,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { createIndexedDbStorageAdapter } from '../storage/indexed-db/indexed-db-storage-adapter';
import { StorageProvider } from '../storage/storage-context';
import {
  createDriveSyncBackend,
  type DriveSyncBackendName,
} from './drive-backend';
import { SyncEngine, type SyncState } from './sync-engine';
import { TrackedStorageAdapter } from './tracked-storage-adapter';

export interface DriveSyncApi extends SyncState {
  configured: boolean;
  name: DriveSyncBackendName;
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  syncNow(): Promise<void>;
}

const SyncContext = createContext<DriveSyncApi | null>(null);

export function SyncProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [system] = useState(() => {
    const storage = createIndexedDbStorageAdapter();
    const backend = createDriveSyncBackend();
    const engine = new SyncEngine({
      storage,
      remote: backend.remote,
      auth: backend.auth,
      onRemoteApplied: () => {
        void queryClient.invalidateQueries();
      },
    });

    return {
      backend,
      engine,
      storage: new TrackedStorageAdapter(storage, () => engine.markDirty()),
    };
  });

  const state = useSyncExternalStore(
    system.engine.subscribe,
    system.engine.getState,
    system.engine.getServerState,
  );

  const value: DriveSyncApi = {
    ...state,
    configured: system.backend.configured,
    name: system.backend.name,
    connect: () => system.engine.connect(),
    disconnect: () => system.engine.disconnect(),
    syncNow: () => system.engine.syncNow(),
  };

  return (
    <SyncContext.Provider value={value}>
      <StorageProvider adapter={system.storage}>{children}</StorageProvider>
    </SyncContext.Provider>
  );
}

export function useDriveSync(): DriveSyncApi {
  const value = useContext(SyncContext);
  if (!value) {
    throw new Error('useDriveSync must be used within SyncProvider');
  }
  return value;
}
