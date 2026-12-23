import {
  storedCatalogItemSchema,
  storedLogEntrySchema,
  storedPersonSchema,
} from '@branz/contracts';
import { z } from 'zod';
import type { SnapshotContents, SnapshotStore } from '../ports';
import {
  CATALOG_ITEMS_STORE,
  IndexedDbDatabase,
  LOG_ENTRIES_STORE,
  PEOPLE_STORE,
  SETTINGS_STORE,
  requestToPromise,
} from './database';
import { GEMINI_API_KEY_SETTING } from './settings-store';

const settingRecordSchema = z.object({
  key: z.string(),
  value: z.string(),
});

const ALL_STORES = [
  PEOPLE_STORE,
  LOG_ENTRIES_STORE,
  CATALOG_ITEMS_STORE,
  SETTINGS_STORE,
] as const;

export function createSnapshotStore(
  database: IndexedDbDatabase,
): SnapshotStore {
  return {
    readAll() {
      return database.read(ALL_STORES, async (transaction) => {
        const [people, logEntries, catalogItems, apiKey] = await Promise.all([
          requestToPromise<unknown[]>(
            transaction.objectStore(PEOPLE_STORE).getAll(),
          ),
          requestToPromise<unknown[]>(
            transaction.objectStore(LOG_ENTRIES_STORE).getAll(),
          ),
          requestToPromise<unknown[]>(
            transaction.objectStore(CATALOG_ITEMS_STORE).getAll(),
          ),
          requestToPromise<unknown | undefined>(
            transaction.objectStore(SETTINGS_STORE).get(GEMINI_API_KEY_SETTING),
          ),
        ]);

        return {
          people: people.map((record) => storedPersonSchema.parse(record)),
          logEntries: logEntries.map((record) =>
            storedLogEntrySchema.parse(record),
          ),
          catalogItems: catalogItems.map((record) =>
            storedCatalogItemSchema.parse(record),
          ),
          geminiApiKey:
            apiKey === undefined
              ? null
              : settingRecordSchema.parse(apiKey).value,
        };
      });
    },

    writeAll(contents: SnapshotContents) {
      return database.write(ALL_STORES, async (transaction) => {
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
          ...contents.people.map((person) =>
            requestToPromise(people.put(person)),
          ),
          ...contents.logEntries.map((entry) =>
            requestToPromise(logEntries.put(entry)),
          ),
          ...contents.catalogItems.map((item) =>
            requestToPromise(catalogItems.put(item)),
          ),
          ...(contents.geminiApiKey
            ? [
                requestToPromise(
                  settings.put({
                    key: GEMINI_API_KEY_SETTING,
                    value: contents.geminiApiKey,
                  }),
                ),
              ]
            : []),
        ]);
      });
    },
  };
}
