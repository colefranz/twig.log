import {
  STORAGE_SNAPSHOT_VERSION,
  storageSnapshotSchema,
  storedCatalogItemSchema,
  storedLogEntrySchema,
  storedPersonSchema,
  type StorageSnapshot,
} from '@branz/contracts';
import type { SnapshotStorage } from '../storage-adapter';
import {
  CATALOG_ITEMS_STORE,
  LOG_ENTRIES_STORE,
  PEOPLE_STORE,
  SETTINGS_STORE,
  requestToPromise,
  type IndexedDbDatabase,
} from './database';
import { GEMINI_API_KEY_SETTING, type SettingRecord } from './settings-storage';

export function createSnapshotStorage(
  database: IndexedDbDatabase,
): SnapshotStorage {
  return {
    exportSnapshot() {
      return database.read(
        [PEOPLE_STORE, LOG_ENTRIES_STORE, CATALOG_ITEMS_STORE, SETTINGS_STORE],
        async (transaction): Promise<StorageSnapshot> => {
          const [people, logEntries, catalogItems, apiKeySetting] =
            await Promise.all([
              requestToPromise<unknown[]>(
                transaction.objectStore(PEOPLE_STORE).getAll(),
              ),
              requestToPromise<unknown[]>(
                transaction.objectStore(LOG_ENTRIES_STORE).getAll(),
              ),
              requestToPromise<unknown[]>(
                transaction.objectStore(CATALOG_ITEMS_STORE).getAll(),
              ),
              requestToPromise<SettingRecord | undefined>(
                transaction
                  .objectStore(SETTINGS_STORE)
                  .get(GEMINI_API_KEY_SETTING),
              ),
            ]);

          return {
            version: STORAGE_SNAPSHOT_VERSION,
            exportedAt: database.nextTimestamp(),
            people: people.map((record) => storedPersonSchema.parse(record)),
            logEntries: logEntries.map((record) =>
              storedLogEntrySchema.parse(record),
            ),
            catalogItems: catalogItems.map((record) =>
              storedCatalogItemSchema.parse(record),
            ),
            ...(apiKeySetting ? { geminiApiKey: apiKeySetting.value } : {}),
          };
        },
      );
    },

    importSnapshot(snapshot) {
      const parsed = storageSnapshotSchema.parse(snapshot);

      return database.write(
        [PEOPLE_STORE, LOG_ENTRIES_STORE, CATALOG_ITEMS_STORE, SETTINGS_STORE],
        async (transaction) => {
          const people = transaction.objectStore(PEOPLE_STORE);
          const logEntries = transaction.objectStore(LOG_ENTRIES_STORE);
          const catalogItems = transaction.objectStore(CATALOG_ITEMS_STORE);
          const settings = transaction.objectStore(SETTINGS_STORE);

          await Promise.all([
            requestToPromise(people.clear()),
            requestToPromise(logEntries.clear()),
            requestToPromise(catalogItems.clear()),
          ]);
          await Promise.all([
            ...parsed.people.map((person) =>
              requestToPromise(people.put(person)),
            ),
            ...parsed.logEntries.map((entry) =>
              requestToPromise(logEntries.put(entry)),
            ),
            ...parsed.catalogItems.map((item) =>
              requestToPromise(catalogItems.put(item)),
            ),
            ...(parsed.geminiApiKey
              ? [
                  requestToPromise(
                    settings.put({
                      key: GEMINI_API_KEY_SETTING,
                      value: parsed.geminiApiKey,
                    }),
                  ),
                ]
              : []),
          ]);
        },
      );
    },
  };
}
