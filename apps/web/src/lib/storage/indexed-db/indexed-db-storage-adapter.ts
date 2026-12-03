import type { StorageAdapter } from '../storage-adapter';
import { createCatalogStorage } from './catalog-storage';
import { IndexedDbDatabase, type IndexedDbDatabaseOptions } from './database';
import { createLogEntriesStorage } from './log-entries-storage';
import { createPeopleStorage } from './people-storage';
import { createSnapshotStorage } from './snapshot-storage';

export function createIndexedDbStorageAdapter(
  options: IndexedDbDatabaseOptions = {},
): StorageAdapter {
  const database = new IndexedDbDatabase(options);

  return {
    ...createPeopleStorage(database),
    ...createLogEntriesStorage(database),
    ...createCatalogStorage(database),
    ...createSnapshotStorage(database),
  };
}
