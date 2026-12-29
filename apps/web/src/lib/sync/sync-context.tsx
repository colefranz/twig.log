'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import type { IndexedDbRuntime } from '../storage/indexed-db/indexed-db-storage-adapter';
import { useStorageState } from '../storage/storage-context';
import { removeStaleCloudBackupKeys } from './gist-connection';
import { SYNC_GENERIC_ERROR } from './messages';
import {
  createBrowserSyncController,
  type GistSyncState,
} from './sync-controller';

export interface SyncContextValue {
  readonly state: GistSyncState;
  readonly connect: (token: string) => Promise<void>;
  readonly disconnect: () => void;
  readonly retry: () => void;
}

const DISCONNECTED_STATE: GistSyncState = Object.freeze({
  status: 'disconnected',
  hasPendingChanges: false,
  error: null,
});

const UNAVAILABLE_CONTEXT: SyncContextValue = {
  state: DISCONNECTED_STATE,
  connect: () => Promise.reject(new Error(SYNC_GENERIC_ERROR)),
  disconnect: () => undefined,
  retry: () => undefined,
};

const SyncContext = createContext<SyncContextValue | null>(null);

function ReadySyncProvider({
  runtime,
  children,
}: {
  readonly runtime: IndexedDbRuntime;
  readonly children: ReactNode;
}) {
  const controller = useMemo(
    () =>
      createBrowserSyncController({
        storage: runtime.storage,
        snapshot: runtime.snapshot,
      }),
    [runtime],
  );

  useEffect(() => {
    removeStaleCloudBackupKeys();
    controller.start();
    return () => {
      controller.dispose();
    };
  }, [controller]);

  const state = useSyncExternalStore(
    controller.subscribe,
    controller.getState,
    controller.getState,
  );
  const connect = useCallback(
    (token: string) => {
      controller.start();
      return controller.connect(token);
    },
    [controller],
  );
  const disconnect = useCallback(() => {
    controller.disconnect();
  }, [controller]);
  const retry = useCallback(() => {
    controller.retry();
  }, [controller]);

  const value = useMemo<SyncContextValue>(
    () => ({ state, connect, disconnect, retry }),
    [state, connect, disconnect, retry],
  );

  return <SyncContext.Provider value={value}>{children}</SyncContext.Provider>;
}

export function SyncProvider({ children }: { readonly children: ReactNode }) {
  const storage = useStorageState();
  if (storage.status !== 'ready') {
    return (
      <SyncContext.Provider value={UNAVAILABLE_CONTEXT}>
        {children}
      </SyncContext.Provider>
    );
  }
  return (
    <ReadySyncProvider runtime={storage.runtime}>{children}</ReadySyncProvider>
  );
}

export function useSync(): SyncContextValue {
  const value = useContext(SyncContext);
  if (!value) {
    throw new Error('useSync must be used within SyncProvider');
  }
  return value;
}
