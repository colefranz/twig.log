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
import { refreshGeminiApiKey } from '../ai/api-key';
import { createIndexedDbStorageAdapter } from '../storage/indexed-db/indexed-db-storage-adapter';
import { StorageProvider } from '../storage/storage-context';
import {
  createCloudBackupBackend,
  type CloudCredential,
} from './cloud-backup-backend';
import {
  createCloudBackupSettingsStore,
  removeStaleCloudBackupKeys,
} from './cloud-backup-settings';
import { SyncEngine, type SyncState } from './sync-engine';

export interface CloudBackupApi extends SyncState {
  name: string;
  summary: string;
  credential: CloudCredential;
  hasCredential: boolean;
  connect(secret?: string): Promise<void>;
  disconnect(): Promise<void>;
  syncNow(): Promise<void>;
}

const SyncContext = createContext<CloudBackupApi | null>(null);

export function SyncProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [system] = useState(() => {
    removeStaleCloudBackupKeys();
    const backend = createCloudBackupBackend();
    let notifyWrite: () => void = () => undefined;
    const storage = createIndexedDbStorageAdapter({
      onWrite: () => notifyWrite(),
    });

    const engine = new SyncEngine({
      storage,
      remote: backend.remote,
      auth: backend.auth,
      settings: createCloudBackupSettingsStore(backend.settingsKey),
      onRemoteApplied: () => {
        void refreshGeminiApiKey(storage);
        void queryClient.invalidateQueries();
      },
    });
    notifyWrite = () => engine.markDirty();

    return { backend, engine, storage };
  });

  useEffect(() => {
    system.engine.startAutoSync();
    return () => system.engine.stopAutoSync();
  }, [system.engine]);

  const state = useSyncExternalStore(
    system.engine.subscribe,
    system.engine.getState,
    system.engine.getServerState,
  );

  const value: CloudBackupApi = {
    ...state,
    name: system.backend.name,
    summary: system.backend.summary,
    credential: system.backend.credential,
    hasCredential: system.backend.auth.hasToken(),
    connect: (secret) => system.engine.connect(secret),
    disconnect: () => system.engine.disconnect(),
    syncNow: () => system.engine.syncNow(),
  };

  return (
    <SyncContext.Provider value={value}>
      <StorageProvider adapter={system.storage}>{children}</StorageProvider>
    </SyncContext.Provider>
  );
}

export function useCloudBackup(): CloudBackupApi {
  const value = useContext(SyncContext);
  if (!value) {
    throw new Error('useCloudBackup must be used within SyncProvider');
  }
  return value;
}
