'use client';

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { IndexedDbStorageAdapter } from '../storage/indexed-db-storage-adapter';
import { StorageProvider } from '../storage/storage-context';
import { DriveAuth, getGoogleClientId } from './drive-auth';
import { GoogleDriveSyncProvider } from './google-drive-sync-provider';
import {
  SyncEngine,
  type ConflictResolution,
  type SyncState,
} from './sync-engine';
import { TrackedStorageAdapter } from './tracked-storage-adapter';

export interface DriveSyncApi extends SyncState {
  configured: boolean;
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  syncNow(): Promise<void>;
  resolveConflict(choice: ConflictResolution): Promise<void>;
}

const SyncContext = createContext<DriveSyncApi | null>(null);

export function SyncProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [system] = useState(() => {
    const storage = new IndexedDbStorageAdapter();
    const auth = new DriveAuth();
    const engine = new SyncEngine({
      storage,
      remote: new GoogleDriveSyncProvider(auth),
      auth,
      onRemoteApplied: () => {
        void queryClient.invalidateQueries();
      },
    });

    return {
      engine,
      storage: new TrackedStorageAdapter(storage, () => engine.markDirty()),
    };
  });

  useEffect(() => system.engine.start(), [system]);

  const state = useSyncExternalStore(
    system.engine.subscribe,
    system.engine.getState,
    system.engine.getServerState,
  );

  const value: DriveSyncApi = {
    ...state,
    configured: Boolean(getGoogleClientId()),
    connect: () => system.engine.connect(),
    disconnect: () => system.engine.disconnect(),
    syncNow: () => system.engine.syncNow(),
    resolveConflict: (choice) => system.engine.resolveConflict(choice),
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
