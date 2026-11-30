'use client';

import { createContext, useContext, useState, type ReactNode } from 'react';
import { IndexedDbStorageAdapter } from './indexed-db-storage-adapter';
import type { StorageAdapter } from './storage-adapter';

const StorageAdapterContext = createContext<StorageAdapter | null>(null);

export function StorageProvider({
  children,
  adapter,
}: {
  children: ReactNode;
  adapter?: StorageAdapter;
}) {
  const [storage] = useState(() => adapter ?? new IndexedDbStorageAdapter());

  return (
    <StorageAdapterContext.Provider value={storage}>
      {children}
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
