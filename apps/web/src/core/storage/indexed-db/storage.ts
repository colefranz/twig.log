import type { Storage, StorageClock } from '../ports';
import { IndexedDbDatabase, type IndexedDbDatabaseOptions } from './database';
import { createJournalStore } from './journal-store';
import { createPeopleStore } from './people-store';
import { createSettingsStore } from './settings-store';
import { createSnapshotStore } from './snapshot-store';

export function createStorageClock(database: IndexedDbDatabase): StorageClock {
  return {
    now: () => database.now(),
    nextTimestamp: () => database.nextTimestamp(),
    createId: () => database.createId(),
  };
}

export function createStorageFromDatabase(
  database: IndexedDbDatabase,
): Storage {
  return {
    clock: createStorageClock(database),
    people: createPeopleStore(database),
    journal: createJournalStore(database),
    settings: createSettingsStore(database),
    snapshot: createSnapshotStore(database),
  };
}

export function createIndexedDbStorage(
  options: IndexedDbDatabaseOptions = {},
): Storage {
  return createStorageFromDatabase(new IndexedDbDatabase(options));
}
