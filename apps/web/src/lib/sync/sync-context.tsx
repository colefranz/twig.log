'use client';

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { OfflineQueueProvider } from '../queue/offline-queue-context';
import { createIndexedDbRuntime } from '../storage/indexed-db/indexed-db-storage-adapter';
import { StorageProvider } from '../storage/storage-context';
import {
  createCloudBackupBackend,
  type CloudCredential,
} from './cloud-backup-backend';
import {
  createCloudBackupSettingsStore,
  removeStaleCloudBackupKeys,
} from './cloud-backup-settings';
import { SyncEngine, type SyncState } from '../../core/sync/sync-engine';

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
  const [system] = useState(() => {
    removeStaleCloudBackupKeys();
    const backend = createCloudBackupBackend();
    let notifyWrite: () => void = () => undefined;
    const runtime = createIndexedDbRuntime({
      onWrite: (event) => {
        if (event.origin === 'local') {
          notifyWrite();
        }
      },
    });

    const engine = new SyncEngine({
      snapshot: runtime.snapshot,
      transport: backend.transport,
      auth: backend.auth,
      settings: createCloudBackupSettingsStore(backend.settingsKey),
    });
    notifyWrite = () => engine.markDirty();

    return { backend, engine, runtime };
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
      <StorageProvider runtime={system.runtime}>
        <OfflineQueueProvider>{children}</OfflineQueueProvider>
      </StorageProvider>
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
