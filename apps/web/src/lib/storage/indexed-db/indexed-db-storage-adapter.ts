import { createSnapshot, type Snapshot } from '../../../core/snapshot';
import { createStorageFromDatabase, type Storage } from '../../../core/storage';
import type { StorageAdapter } from '../storage-adapter';
import {
  IndexedDbDatabase,
  type IndexedDbDatabaseOptions,
} from '../../../core/storage/indexed-db/database';
import { createJournal } from './journal';
import { createPeopleStorage } from './people-storage';
import { createSettingsStorage } from './settings-storage';
import { createSnapshotStorage } from './snapshot-storage';

export interface IndexedDbRuntime {
  readonly adapter: StorageAdapter;
  readonly storage: Storage;
  readonly snapshot: Snapshot;
}

export function createIndexedDbRuntime(
  options: IndexedDbDatabaseOptions = {},
): IndexedDbRuntime {
  const database = new IndexedDbDatabase(options);
  const storage = createStorageFromDatabase(database);
  const snapshot = createSnapshot({ storage });

  return {
    adapter: {
      ...createPeopleStorage(database),
      ...createJournal(database),
      ...createSettingsStorage(database),
      ...createSnapshotStorage(snapshot),
    },
    storage,
    snapshot,
  };
}

export function createIndexedDbStorageAdapter(
  options: IndexedDbDatabaseOptions = {},
): StorageAdapter {
  return createIndexedDbRuntime(options).adapter;
}
