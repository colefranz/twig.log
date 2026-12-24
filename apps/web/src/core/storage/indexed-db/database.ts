import {
  storedCatalogItemSchema,
  storedLogEntrySchema,
  storedPersonSchema,
} from '@branz/contracts';
import {
  createDatabase,
  defineDatabase,
  type IndexedDbDatabase as LocalFirstIndexedDbDatabase,
  type IndexedDbDatabaseOptions as LocalFirstDatabaseOptions,
  type SchemasOf,
  type StoreHandles,
  type StoresOf,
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

const parsePerson = (value: unknown) => storedPersonSchema.parse(value);
const parseLogEntry = (value: unknown) => storedLogEntrySchema.parse(value);
const parseCatalogItem = (value: unknown) =>
  storedCatalogItemSchema.parse(value);
const parseSetting = (value: unknown) => settingRecordSchema.parse(value);

const APP_DATABASE_DEFINITION = defineDatabase({
  name: DATABASE_NAME,
  version: DATABASE_VERSION,
  stores: {
    people: {
      keyPath: 'id',
      indexes: [
        { name: PEOPLE_BY_NAME_INDEX, keyPath: 'nameKey', unique: true },
      ],
      parse: parsePerson,
      validate: parsePerson,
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
      parse: parseLogEntry,
      validate: parseLogEntry,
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
      parse: parseCatalogItem,
      validate: parseCatalogItem,
    },
    settings: {
      keyPath: 'key',
      parse: parseSetting,
      validate: parseSetting,
    },
  },
});

export type AppDatabaseDefinition = typeof APP_DATABASE_DEFINITION;
export type AppSchemas = SchemasOf<AppDatabaseDefinition>;
export type AppStores = StoresOf<AppSchemas>;
export type IndexedDbDatabase = LocalFirstIndexedDbDatabase<AppSchemas>;
export type LedgerStoreHandles = StoreHandles<
  AppSchemas,
  (typeof LEDGER_STORES)[number]
>;
export type IndexedDbDatabaseOptions = LocalFirstDatabaseOptions<
  keyof AppSchemas & string
> & {
  readonly databaseName?: string;
};

export function createAppDatabase(
  options: IndexedDbDatabaseOptions = {},
): IndexedDbDatabase {
  const { databaseName, ...runtimeOptions } = options;
  return createDatabase(
    databaseName
      ? { ...APP_DATABASE_DEFINITION, name: databaseName }
      : APP_DATABASE_DEFINITION,
    runtimeOptions,
  );
}
