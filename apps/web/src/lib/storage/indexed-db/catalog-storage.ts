import {
  storedCatalogItemSchema,
  type MacroEntryInput,
  type StoredCatalogItem,
  type StoredLogEntry,
} from '@branz/contracts';
import type { CatalogStorage } from '../storage-adapter';
import {
  CATALOG_ITEMS_BY_PERSON_INDEX,
  CATALOG_ITEMS_BY_PERSON_NAME_INDEX,
  CATALOG_ITEMS_STORE,
  LOG_ENTRIES_STORE,
  PEOPLE_STORE,
  requestToPromise,
  type IndexedDbDatabase,
} from './database';
import { requireActivePerson } from './people-storage';
import {
  combineDateAndTime,
  createStoredLogEntry,
  normalizeName,
  parseDate,
  toCatalogItem,
  toLogEntry,
} from './records';

const QUICK_ADD_CATALOG_LIMIT = 6;

export function createCatalogStorage(
  database: IndexedDbDatabase,
): CatalogStorage {
  return {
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
      const name = input.name.trim();
      const normalizedName = normalizeName(name);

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
            throw new Error(`CatalogItem "${name}" already exists`);
          }

          const revived: StoredCatalogItem = {
            ...existing,
            name,
            normalizedName,
            calories: input.calories,
            protein: input.protein,
            carbs: input.carbs,
            isFavorite: false,
            logCount: 0,
            lastLoggedAt: timestamp,
            createdAt: timestamp,
            updatedAt: timestamp,
            deletedAt: null,
          };
          await requestToPromise(store.put(revived));
          return toCatalogItem(revived);
        }

        const item: StoredCatalogItem = {
          id: database.createId(),
          personId,
          name,
          normalizedName,
          calories: input.calories,
          protein: input.protein,
          carbs: input.carbs,
          isFavorite: false,
          logCount: 0,
          lastLoggedAt: timestamp,
          createdAt: timestamp,
          updatedAt: timestamp,
          deletedAt: null,
        };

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
          calories: input.calories,
          protein: input.protein,
          carbs: input.carbs,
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

          const logStore = transaction.objectStore(LOG_ENTRIES_STORE);
          const catalogStore = transaction.objectStore(CATALOG_ITEMS_STORE);
          const entries: StoredLogEntry[] = [];
          const loggedAt = combineDateAndTime(loggedDate, database.now());

          for (const catalogItemId of input.catalogItemIds) {
            const timestamp = database.nextTimestamp();
            const item = await requireActiveCatalogItem(
              catalogStore,
              personId,
              catalogItemId,
            );
            const entry = createStoredLogEntry({
              id: database.createId(),
              personId,
              loggedDate,
              loggedAt,
              name: item.name,
              calories: item.calories,
              protein: item.protein,
              carbs: item.carbs,
              status,
              timestamp,
            });

            entries.push(entry);
            await requestToPromise(logStore.add(entry));
            if (status === 'eaten') {
              await requestToPromise(
                catalogStore.put({
                  ...item,
                  logCount: item.logCount + 1,
                  lastLoggedAt: timestamp,
                  updatedAt: timestamp,
                }),
              );
            }
          }

          return entries.map(toLogEntry);
        },
      );
    },
  };
}

export async function recordLoggedFood(
  database: IndexedDbDatabase,
  store: IDBObjectStore,
  personId: string,
  item: MacroEntryInput,
  timestamp: string,
): Promise<void> {
  const normalizedName = normalizeName(item.name);
  if (!normalizedName) {
    return;
  }

  const record = await requestToPromise<unknown | undefined>(
    store
      .index(CATALOG_ITEMS_BY_PERSON_NAME_INDEX)
      .get([personId, normalizedName]),
  );

  if (record) {
    const existing = storedCatalogItemSchema.parse(record);
    const next: StoredCatalogItem =
      existing.deletedAt === null
        ? {
            ...existing,
            logCount: existing.logCount + 1,
            lastLoggedAt: timestamp,
            updatedAt: timestamp,
          }
        : {
            ...existing,
            name: item.name.trim(),
            calories: item.calories,
            protein: item.protein,
            carbs: item.carbs,
            isFavorite: false,
            logCount: 1,
            lastLoggedAt: timestamp,
            createdAt: timestamp,
            updatedAt: timestamp,
            deletedAt: null,
          };
    await requestToPromise(store.put(next));
    return;
  }

  const created: StoredCatalogItem = {
    id: database.createId(),
    personId,
    name: item.name.trim(),
    normalizedName,
    calories: item.calories,
    protein: item.protein,
    carbs: item.carbs,
    isFavorite: false,
    logCount: 1,
    lastLoggedAt: timestamp,
    createdAt: timestamp,
    updatedAt: timestamp,
    deletedAt: null,
  };
  await requestToPromise(store.add(created));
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
