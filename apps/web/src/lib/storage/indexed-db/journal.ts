import {
  dateParamSchema,
  pickNutrients,
  pickTargets,
  storedCatalogItemSchema,
  storedLogEntrySchema,
  type CatalogItem,
  type LogEntry,
  type LogEntryStatus,
  type NutrientEntryInput,
  type NutrientValues,
  type StoredCatalogItem,
  type StoredLogEntry,
} from '@branz/contracts';
import dayjs from 'dayjs';
import type { CatalogStorage, LogEntriesStorage } from '../storage-adapter';
import {
  CATALOG_ITEMS_BY_PERSON_INDEX,
  CATALOG_ITEMS_BY_PERSON_NAME_INDEX,
  CATALOG_ITEMS_STORE,
  LOG_ENTRIES_BY_PERSON_DATE_INDEX,
  LOG_ENTRIES_BY_PERSON_INDEX,
  LOG_ENTRIES_STORE,
  PEOPLE_STORE,
  requestToPromise,
  type IndexedDbDatabase,
} from './database';
import { normalizeName, requireActivePerson, sumTotals } from './records';

export type JournalStorage = LogEntriesStorage & CatalogStorage;

const QUICK_ADD_CATALOG_LIMIT = 6;

export function createJournal(database: IndexedDbDatabase): JournalStorage {
  return {
    getDailyMeals(personId, date) {
      const loggedDate = parseDate(date);

      return database.read(
        [PEOPLE_STORE, LOG_ENTRIES_STORE],
        async (transaction) => {
          const person = await requireActivePerson(
            transaction.objectStore(PEOPLE_STORE),
            personId,
          );
          const logRecords = await requestToPromise<unknown[]>(
            transaction
              .objectStore(LOG_ENTRIES_STORE)
              .index(LOG_ENTRIES_BY_PERSON_DATE_INDEX)
              .getAll([personId, loggedDate]),
          );
          const records = logRecords
            .map((record) => storedLogEntrySchema.parse(record))
            .filter((entry) => entry.deletedAt === null);
          const entries = records
            .filter((entry) => entry.status === 'eaten')
            .sort(
              (left, right) =>
                (left.loggedAt ?? left.createdAt).localeCompare(
                  right.loggedAt ?? right.createdAt,
                ) || left.createdAt.localeCompare(right.createdAt),
            )
            .map(toLogEntry);
          const plannedEntries = records
            .filter((entry) => entry.status === 'planned')
            .sort((left, right) =>
              left.createdAt.localeCompare(right.createdAt),
            )
            .map(toLogEntry);

          return {
            entries,
            plannedEntries,
            totals: sumTotals(entries),
            plannedTotals: sumTotals(plannedEntries),
            targets: pickTargets(person),
            nutrientStates: person.nutrientStates,
          };
        },
      );
    },

    listLogEntries(personId, from, to) {
      const range = IDBKeyRange.bound(
        [personId, parseDate(from)],
        [personId, parseDate(to)],
      );

      return database.read([LOG_ENTRIES_STORE], async (transaction) => {
        const logRecords = await requestToPromise<unknown[]>(
          transaction
            .objectStore(LOG_ENTRIES_STORE)
            .index(LOG_ENTRIES_BY_PERSON_DATE_INDEX)
            .getAll(range),
        );

        return logRecords
          .map((record) => storedLogEntrySchema.parse(record))
          .filter((entry) => entry.deletedAt === null)
          .sort(
            (left, right) =>
              left.loggedDate.localeCompare(right.loggedDate) ||
              (left.loggedAt ?? left.createdAt).localeCompare(
                right.loggedAt ?? right.createdAt,
              ) ||
              left.createdAt.localeCompare(right.createdAt),
          )
          .map(toLogEntry);
      });
    },

    createLogEntry(personId, input) {
      const date = parseDate(input.date);
      const loggedAt =
        input.loggedAt ?? combineDateAndTime(date, database.now());
      const loggedDate = input.loggedAt ? toLoggedDate(input.loggedAt) : date;
      const status = input.status ?? 'eaten';

      return database.write(mealStores(status), async (transaction) => {
        await requireActivePerson(
          transaction.objectStore(PEOPLE_STORE),
          personId,
        );

        const entry = await commitMeal(database, transaction, {
          personId,
          loggedDate,
          loggedAt,
          name: input.name,
          ...pickNutrients(input),
          status,
          timestamp: database.nextTimestamp(),
        });

        return toLogEntry(entry);
      });
    },

    createLogEntries(personId, date, items, status = 'eaten') {
      const loggedDate = parseDate(date);
      if (items.length === 0) {
        return Promise.resolve([]);
      }

      return database.write(mealStores(status), async (transaction) => {
        await requireActivePerson(
          transaction.objectStore(PEOPLE_STORE),
          personId,
        );

        const entries: StoredLogEntry[] = [];
        const loggedAt = combineDateAndTime(loggedDate, database.now());

        for (const item of items) {
          const entry = await commitMeal(database, transaction, {
            personId,
            loggedDate,
            loggedAt,
            name: item.name,
            ...pickNutrients(item),
            status,
            timestamp: database.nextTimestamp(),
          });
          entries.push(entry);
        }

        return entries.map(toLogEntry);
      });
    },

    updateLogEntry(personId, id, input) {
      return database.write(
        [LOG_ENTRIES_STORE, CATALOG_ITEMS_STORE],
        async (transaction) => {
          const store = transaction.objectStore(LOG_ENTRIES_STORE);
          const entry = await requireLogEntry(store, id);
          if (entry.personId !== personId || entry.deletedAt !== null) {
            throw new Error('Log entry not found');
          }

          const timestamp = database.nextTimestamp();
          const status = input.status ?? entry.status;
          const becomingEaten =
            entry.status === 'planned' && status === 'eaten';
          const loggedAt =
            input.loggedAt ??
            (becomingEaten
              ? combineDateAndTime(entry.loggedDate, database.now())
              : entry.loggedAt);

          const updated: StoredLogEntry = {
            ...entry,
            name: input.name.trim(),
            ...pickNutrients(input),
            status,
            ...(loggedAt
              ? { loggedAt, loggedDate: toLoggedDate(loggedAt) }
              : {}),
            updatedAt: timestamp,
          };

          await requestToPromise(store.put(updated));
          if (updated.status === 'eaten') {
            await projectEatenFood(
              database,
              transaction,
              personId,
              updated,
              timestamp,
            );
          }
          return toLogEntry(updated);
        },
      );
    },

    markLogEntryEaten(personId, id) {
      return database.write(
        [LOG_ENTRIES_STORE, CATALOG_ITEMS_STORE],
        async (transaction) => {
          const store = transaction.objectStore(LOG_ENTRIES_STORE);
          const entry = await requireLogEntry(store, id);
          if (entry.personId !== personId || entry.deletedAt !== null) {
            throw new Error('Log entry not found');
          }
          if (entry.status === 'eaten') {
            return toLogEntry(entry);
          }

          const timestamp = database.nextTimestamp();
          const loggedAt = combineDateAndTime(entry.loggedDate, database.now());
          const updated: StoredLogEntry = {
            ...entry,
            status: 'eaten',
            loggedAt,
            loggedDate: toLoggedDate(loggedAt),
            updatedAt: timestamp,
          };

          await requestToPromise(store.put(updated));
          await projectEatenFood(
            database,
            transaction,
            personId,
            updated,
            timestamp,
          );
          return toLogEntry(updated);
        },
      );
    },

    deleteLogEntry(personId, id) {
      return database.write([LOG_ENTRIES_STORE], async (transaction) => {
        const store = transaction.objectStore(LOG_ENTRIES_STORE);
        const entry = await requireLogEntry(store, id);
        if (entry.personId !== personId) {
          throw new Error('Log entry not found');
        }
        if (entry.deletedAt !== null) {
          return;
        }

        const timestamp = database.nextTimestamp();
        await requestToPromise(
          store.put({ ...entry, updatedAt: timestamp, deletedAt: timestamp }),
        );
      });
    },

    async listCatalogItems(personId) {
      const items = await readCatalogItems(database, personId);
      return items
        .sort(
          (left, right) =>
            Number(right.isFavorite) - Number(left.isFavorite) ||
            right.logCount - left.logCount ||
            left.name.localeCompare(right.name),
        )
        .map(toCatalogItem);
    },

    async listQuickAddChips(personId) {
      const items = await readCatalogItems(database, personId);
      const sorted = items.sort(
        (left, right) =>
          Number(right.isFavorite) - Number(left.isFavorite) ||
          right.logCount - left.logCount ||
          right.lastLoggedAt.localeCompare(left.lastLoggedAt),
      );
      const favorites = sorted.filter((item) => item.isFavorite);
      const others = sorted.filter((item) => !item.isFavorite);
      const otherLimit = Math.max(
        0,
        QUICK_ADD_CATALOG_LIMIT - favorites.length,
      );

      return [...favorites, ...others.slice(0, otherLimit)].map(toCatalogItem);
    },

    createCatalogItem(personId, input) {
      const normalizedName = normalizeName(input.name);

      return database.write([CATALOG_ITEMS_STORE], async (transaction) => {
        const store = transaction.objectStore(CATALOG_ITEMS_STORE);
        const existingRecord = await requestToPromise<unknown | undefined>(
          store
            .index(CATALOG_ITEMS_BY_PERSON_NAME_INDEX)
            .get([personId, normalizedName]),
        );
        const timestamp = database.nextTimestamp();

        if (existingRecord) {
          const existing = storedCatalogItemSchema.parse(existingRecord);
          if (existing.deletedAt === null) {
            throw new Error(
              `CatalogItem "${input.name.trim()}" already exists`,
            );
          }

          const revived = reviveCatalogRecord(existing, input, timestamp);
          await requestToPromise(store.put(revived));
          return toCatalogItem(revived);
        }

        const item = createCatalogRecord(database, personId, input, timestamp);
        await requestToPromise(store.add(item));
        return toCatalogItem(item);
      });
    },

    updateCatalogItem(personId, id, input) {
      const name = input.name.trim();
      const normalizedName = normalizeName(name);

      return database.write([CATALOG_ITEMS_STORE], async (transaction) => {
        const store = transaction.objectStore(CATALOG_ITEMS_STORE);
        const item = await requireActiveCatalogItem(store, personId, id);

        if (normalizedName !== item.normalizedName) {
          const existing = await requestToPromise<unknown | undefined>(
            store
              .index(CATALOG_ITEMS_BY_PERSON_NAME_INDEX)
              .get([personId, normalizedName]),
          );
          if (existing) {
            throw new Error(`CatalogItem "${name}" already exists`);
          }
        }

        const updated: StoredCatalogItem = {
          ...item,
          name,
          normalizedName,
          ...pickNutrients(input),
          updatedAt: database.nextTimestamp(),
        };

        await requestToPromise(store.put(updated));
        return toCatalogItem(updated);
      });
    },

    setCatalogFavorite(personId, id, isFavorite) {
      return database.write([CATALOG_ITEMS_STORE], async (transaction) => {
        const store = transaction.objectStore(CATALOG_ITEMS_STORE);
        const item = await requireActiveCatalogItem(store, personId, id);
        const updated: StoredCatalogItem = {
          ...item,
          isFavorite,
          updatedAt: database.nextTimestamp(),
        };

        await requestToPromise(store.put(updated));
        return toCatalogItem(updated);
      });
    },

    deleteCatalogItem(personId, id) {
      return database.write([CATALOG_ITEMS_STORE], async (transaction) => {
        const store = transaction.objectStore(CATALOG_ITEMS_STORE);
        const item = await requireCatalogItem(store, personId, id);
        if (item.deletedAt !== null) {
          return;
        }

        const timestamp = database.nextTimestamp();
        await requestToPromise(
          store.put({ ...item, updatedAt: timestamp, deletedAt: timestamp }),
        );
      });
    },

    quickLogCatalogItems(personId, input) {
      const loggedDate = parseDate(input.date);
      const status = input.status ?? 'eaten';

      return database.write(
        [PEOPLE_STORE, LOG_ENTRIES_STORE, CATALOG_ITEMS_STORE],
        async (transaction) => {
          await requireActivePerson(
            transaction.objectStore(PEOPLE_STORE),
            personId,
          );

          const catalogStore = transaction.objectStore(CATALOG_ITEMS_STORE);
          const entries: StoredLogEntry[] = [];
          const loggedAt = combineDateAndTime(loggedDate, database.now());

          for (const catalogItemId of input.catalogItemIds) {
            const item = await requireActiveCatalogItem(
              catalogStore,
              personId,
              catalogItemId,
            );
            const entry = await commitMeal(database, transaction, {
              personId,
              loggedDate,
              loggedAt,
              name: item.name,
              ...pickNutrients(item),
              status,
              timestamp: database.nextTimestamp(),
            });
            entries.push(entry);
          }

          return entries.map(toLogEntry);
        },
      );
    },
  };
}

export async function tombstoneJournalForPerson(
  transaction: IDBTransaction,
  personId: string,
  timestamp: string,
): Promise<void> {
  const logs = transaction.objectStore(LOG_ENTRIES_STORE);
  const catalog = transaction.objectStore(CATALOG_ITEMS_STORE);
  const [logRecords, catalogRecords] = await Promise.all([
    requestToPromise<unknown[]>(
      logs.index(LOG_ENTRIES_BY_PERSON_INDEX).getAll(personId),
    ),
    requestToPromise<unknown[]>(
      catalog.index(CATALOG_ITEMS_BY_PERSON_INDEX).getAll(personId),
    ),
  ]);

  await Promise.all([
    ...logRecords.map((logRecord) => {
      const entry = storedLogEntrySchema.parse(logRecord);
      return requestToPromise(
        logs.put({ ...entry, updatedAt: timestamp, deletedAt: timestamp }),
      );
    }),
    ...catalogRecords.map((catalogRecord) => {
      const item = storedCatalogItemSchema.parse(catalogRecord);
      return requestToPromise(
        catalog.put({ ...item, updatedAt: timestamp, deletedAt: timestamp }),
      );
    }),
  ]);
}

interface MealDraft extends NutrientValues {
  personId: string;
  loggedDate: string;
  loggedAt: string;
  name: string;
  status: LogEntryStatus;
  timestamp: string;
}

interface LogEntryDraft extends MealDraft {
  id: string;
}

function mealStores(status: LogEntryStatus): string[] {
  return status === 'eaten'
    ? [PEOPLE_STORE, LOG_ENTRIES_STORE, CATALOG_ITEMS_STORE]
    : [PEOPLE_STORE, LOG_ENTRIES_STORE];
}

async function commitMeal(
  database: IndexedDbDatabase,
  transaction: IDBTransaction,
  draft: MealDraft,
): Promise<StoredLogEntry> {
  const entry = createStoredLogEntry({ id: database.createId(), ...draft });
  await requestToPromise(transaction.objectStore(LOG_ENTRIES_STORE).add(entry));
  if (draft.status === 'eaten') {
    await projectEatenFood(
      database,
      transaction,
      draft.personId,
      draft,
      draft.timestamp,
    );
  }
  return entry;
}

async function projectEatenFood(
  database: IndexedDbDatabase,
  transaction: IDBTransaction,
  personId: string,
  item: NutrientEntryInput,
  timestamp: string,
): Promise<void> {
  const normalizedName = normalizeName(item.name);
  if (!normalizedName) {
    return;
  }

  const store = transaction.objectStore(CATALOG_ITEMS_STORE);
  const record = await requestToPromise<unknown | undefined>(
    store
      .index(CATALOG_ITEMS_BY_PERSON_NAME_INDEX)
      .get([personId, normalizedName]),
  );

  if (!record) {
    const created = bumpCatalogRecord(
      createCatalogRecord(database, personId, item, timestamp),
      item,
      timestamp,
    );
    await requestToPromise(store.add(created));
    return;
  }

  const existing = storedCatalogItemSchema.parse(record);
  const next =
    existing.deletedAt === null
      ? bumpCatalogRecord(existing, item, timestamp)
      : bumpCatalogRecord(
          reviveCatalogRecord(existing, item, timestamp),
          item,
          timestamp,
        );
  await requestToPromise(store.put(next));
}

function createCatalogRecord(
  database: IndexedDbDatabase,
  personId: string,
  item: NutrientEntryInput,
  timestamp: string,
): StoredCatalogItem {
  return {
    id: database.createId(),
    personId,
    name: item.name.trim(),
    normalizedName: normalizeName(item.name),
    ...pickNutrients(item),
    isFavorite: false,
    logCount: 0,
    lastLoggedAt: timestamp,
    createdAt: timestamp,
    updatedAt: timestamp,
    deletedAt: null,
  };
}

function reviveCatalogRecord(
  existing: StoredCatalogItem,
  item: NutrientEntryInput,
  timestamp: string,
): StoredCatalogItem {
  return {
    ...existing,
    name: item.name.trim(),
    normalizedName: normalizeName(item.name),
    ...pickNutrients(item),
    isFavorite: false,
    logCount: 0,
    lastLoggedAt: timestamp,
    createdAt: timestamp,
    updatedAt: timestamp,
    deletedAt: null,
  };
}

function bumpCatalogRecord(
  existing: StoredCatalogItem,
  item: NutrientEntryInput,
  timestamp: string,
): StoredCatalogItem {
  return {
    ...existing,
    ...pickNutrients(item),
    logCount: existing.logCount + 1,
    lastLoggedAt: timestamp,
    updatedAt: timestamp,
  };
}

function parseDate(date: string): string {
  const parsed = dateParamSchema.safeParse(date);
  if (!parsed.success) {
    throw new Error('Invalid date format. Expected YYYY-MM-DD');
  }
  return parsed.data;
}

function toLoggedDate(loggedAt: string): string {
  return dayjs(loggedAt).format('YYYY-MM-DD');
}

function combineDateAndTime(date: string, now: Date): string {
  return dayjs(`${date}T${dayjs(now).format('HH:mm:ss')}`).toISOString();
}

function createStoredLogEntry(draft: LogEntryDraft): StoredLogEntry {
  return {
    id: draft.id,
    personId: draft.personId,
    loggedDate: draft.loggedDate,
    loggedAt: draft.loggedAt,
    name: draft.name.trim(),
    ...pickNutrients(draft),
    status: draft.status,
    createdAt: draft.timestamp,
    updatedAt: draft.timestamp,
    deletedAt: null,
  };
}

function toLogEntry(entry: StoredLogEntry): LogEntry {
  return {
    id: entry.id,
    personId: entry.personId,
    loggedDate: entry.loggedDate,
    loggedAt: entry.loggedAt ?? entry.createdAt,
    name: entry.name,
    ...pickNutrients(entry),
    status: entry.status,
    createdAt: entry.createdAt,
  };
}

function toCatalogItem(item: StoredCatalogItem): CatalogItem {
  return {
    id: item.id,
    personId: item.personId,
    name: item.name,
    ...pickNutrients(item),
    isFavorite: item.isFavorite,
    logCount: item.logCount,
    lastLoggedAt: item.lastLoggedAt,
  };
}

async function readCatalogItems(
  database: IndexedDbDatabase,
  personId: string,
): Promise<StoredCatalogItem[]> {
  return database.read([CATALOG_ITEMS_STORE], async (transaction) => {
    const records = await requestToPromise<unknown[]>(
      transaction
        .objectStore(CATALOG_ITEMS_STORE)
        .index(CATALOG_ITEMS_BY_PERSON_INDEX)
        .getAll(personId),
    );

    return records
      .map((record) => storedCatalogItemSchema.parse(record))
      .filter((item) => item.deletedAt === null);
  });
}

async function requireLogEntry(
  store: IDBObjectStore,
  id: string,
): Promise<StoredLogEntry> {
  const record = await requestToPromise<unknown | undefined>(store.get(id));
  if (!record) {
    throw new Error('Log entry not found');
  }
  return storedLogEntrySchema.parse(record);
}

async function requireActiveCatalogItem(
  store: IDBObjectStore,
  personId: string,
  id: string,
): Promise<StoredCatalogItem> {
  const item = await requireCatalogItem(store, personId, id);
  if (item.deletedAt !== null) {
    throw new Error('Catalog item not found');
  }
  return item;
}

async function requireCatalogItem(
  store: IDBObjectStore,
  personId: string,
  id: string,
): Promise<StoredCatalogItem> {
  const record = await requestToPromise<unknown | undefined>(store.get(id));
  if (!record) {
    throw new Error('Catalog item not found');
  }

  const item = storedCatalogItemSchema.parse(record);
  if (item.personId !== personId) {
    throw new Error('Catalog item not found');
  }
  return item;
}
