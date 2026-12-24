import type { SnapshotContents, SnapshotStore } from '../ports';
import {
  CATALOG_ITEMS_STORE,
  LOG_ENTRIES_STORE,
  PEOPLE_STORE,
  SETTINGS_STORE,
  type IndexedDbDatabase,
} from './database';
import { GEMINI_API_KEY_SETTING } from './settings-store';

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
      return database.read(ALL_STORES, async (stores) => {
        const [people, logEntries, catalogItems, apiKey] = await Promise.all([
          stores.people.getAll(),
          stores.logEntries.getAll(),
          stores.catalogItems.getAll(),
          stores.settings.get(GEMINI_API_KEY_SETTING),
        ]);

        return {
          people,
          logEntries,
          catalogItems,
          geminiApiKey: apiKey?.value ?? null,
        };
      });
    },

    writeAll(contents: SnapshotContents, options) {
      return database.write(
        ALL_STORES,
        async (stores) => {
          await Promise.all([
            stores.people.clear(),
            stores.logEntries.clear(),
            stores.catalogItems.clear(),
          ]);

          await Promise.all([
            ...contents.people.map((person) => stores.people.put(person)),
            ...contents.logEntries.map((entry) => stores.logEntries.put(entry)),
            ...contents.catalogItems.map((item) =>
              stores.catalogItems.put(item),
            ),
            ...(contents.geminiApiKey
              ? [
                  stores.settings.put({
                    key: GEMINI_API_KEY_SETTING,
                    value: contents.geminiApiKey,
                  }),
                ]
              : []),
          ]);
        },
        options,
      );
    },
  };
}
