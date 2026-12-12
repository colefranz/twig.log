import type { StorageAdapter } from '../storage-adapter';
import { IndexedDbDatabase, type IndexedDbDatabaseOptions } from './database';
import { createJournal } from './journal';
import { createPeopleStorage } from './people-storage';
import { createSettingsStorage } from './settings-storage';
import { createSnapshotStorage } from './snapshot-storage';

export function createIndexedDbStorageAdapter(
  options: IndexedDbDatabaseOptions = {},
): StorageAdapter {
  const database = new IndexedDbDatabase(options);

  return {
    ...createPeopleStorage(database),
    ...createJournal(database),
    ...createSettingsStorage(database),
    ...createSnapshotStorage(database),
  };
}
