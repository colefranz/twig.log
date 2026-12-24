import {
  storedCatalogItemSchema,
  storedLogEntrySchema,
  storedPersonSchema,
  type StoredCatalogItem,
  type StoredLogEntry,
  type StoredPerson,
} from '@branz/contracts';
import {
  defineDatabase,
  IndexedDbDatabase as LocalFirstIndexedDbDatabase,
  type DatabaseDefinition,
  type IndexedDbDatabaseOptions as LocalFirstDatabaseOptions,
  type StoreHandles,
} from '@branz/local-first/storage';
import { z } from 'zod';

export const DATABASE_NAME = 'branz-calories';
export const DATABASE_VERSION = 2;

export const PEOPLE_STORE = 'people';
export const LOG_ENTRIES_STORE = 'logEntries';
export const CATALOG_ITEMS_STORE = 'catalogItems';
export const SETTINGS_STORE = 'settings';

export const PEOPLE_BY_NAME_INDEX = 'by_name_key';
export const LOG_ENTRIES_BY_PERSON_INDEX = 'by_person';
export const LOG_ENTRIES_BY_PERSON_DATE_INDEX = 'by_person_date';
export const CATALOG_ITEMS_BY_PERSON_INDEX = 'by_person';
export const CATALOG_ITEMS_BY_PERSON_NAME_INDEX = 'by_person_name';

export const LEDGER_STORES = [
  PEOPLE_STORE,
  LOG_ENTRIES_STORE,
  CATALOG_ITEMS_STORE,
] as const;

const settingRecordSchema = z.object({
  key: z.string(),
  value: z.string(),
});

export type SettingRecord = z.infer<typeof settingRecordSchema>;

export type AppStores = {
  people: StoredPerson;
  logEntries: StoredLogEntry;
  catalogItems: StoredCatalogItem;
  settings: SettingRecord;
};

export type IndexedDbDatabase = LocalFirstIndexedDbDatabase<AppStores>;

export type LedgerStoreHandles = StoreHandles<
  AppStores,
  (typeof LEDGER_STORES)[number]
>;

export type IndexedDbDatabaseOptions = LocalFirstDatabaseOptions & {
  readonly databaseName?: string;
};

const APP_DATABASE_DEFINITION: DatabaseDefinition<AppStores> =
  defineDatabase<AppStores>({
    name: DATABASE_NAME,
    version: DATABASE_VERSION,
    stores: {
      people: {
        keyPath: 'id',
        indexes: [
          { name: PEOPLE_BY_NAME_INDEX, keyPath: 'nameKey', unique: true },
        ],
        parse: (value) => storedPersonSchema.parse(value),
      },
      logEntries: {
        keyPath: 'id',
        indexes: [
          { name: LOG_ENTRIES_BY_PERSON_INDEX, keyPath: 'personId' },
          {
            name: LOG_ENTRIES_BY_PERSON_DATE_INDEX,
            keyPath: ['personId', 'loggedDate'],
          },
        ],
        parse: (value) => storedLogEntrySchema.parse(value),
      },
      catalogItems: {
        keyPath: 'id',
        indexes: [
          { name: CATALOG_ITEMS_BY_PERSON_INDEX, keyPath: 'personId' },
          {
            name: CATALOG_ITEMS_BY_PERSON_NAME_INDEX,
            keyPath: ['personId', 'normalizedName'],
            unique: true,
          },
        ],
        parse: (value) => storedCatalogItemSchema.parse(value),
      },
      settings: {
        keyPath: 'key',
        parse: (value) => settingRecordSchema.parse(value),
      },
    },
  });

export function createAppDatabase(
  options: IndexedDbDatabaseOptions = {},
): IndexedDbDatabase {
  const { databaseName, ...runtimeOptions } = options;
  return new LocalFirstIndexedDbDatabase(
    databaseName
      ? { ...APP_DATABASE_DEFINITION, name: databaseName }
      : APP_DATABASE_DEFINITION,
    runtimeOptions,
  );
}
