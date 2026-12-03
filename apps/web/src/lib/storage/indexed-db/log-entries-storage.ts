import { storedLogEntrySchema, type StoredLogEntry } from '@branz/contracts';
import type { LogEntriesStorage } from '../storage-adapter';
import { recordLoggedFood } from './catalog-storage';
import {
  CATALOG_ITEMS_STORE,
  LOG_ENTRIES_BY_PERSON_DATE_INDEX,
  LOG_ENTRIES_STORE,
  PEOPLE_STORE,
  requestToPromise,
  type IndexedDbDatabase,
} from './database';
import { requireActivePerson } from './people-storage';
import {
  combineDateAndTime,
  createStoredLogEntry,
  parseDate,
  sumTotals,
  toLogEntry,
  toLoggedDate,
} from './records';

export function createLogEntriesStorage(
  database: IndexedDbDatabase,
): LogEntriesStorage {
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
            targets: {
              calories: person.targetCalories,
              protein: person.targetProtein,
              carbs: person.targetCarbs,
            },
          };
        },
      );
    },

    createLogEntry(personId, input) {
      const date = parseDate(input.date);
      const loggedAt =
        input.loggedAt ?? combineDateAndTime(date, database.now());
      const loggedDate = input.loggedAt ? toLoggedDate(input.loggedAt) : date;
      const status = input.status ?? 'eaten';

      return database.write(
        [PEOPLE_STORE, LOG_ENTRIES_STORE, CATALOG_ITEMS_STORE],
        async (transaction) => {
          await requireActivePerson(
            transaction.objectStore(PEOPLE_STORE),
            personId,
          );

          const timestamp = database.nextTimestamp();
          const entry = createStoredLogEntry({
            id: database.createId(),
            personId,
            loggedDate,
            loggedAt,
            name: input.name,
            calories: input.calories,
            protein: input.protein,
            carbs: input.carbs,
            status,
            timestamp,
          });

          await requestToPromise(
            transaction.objectStore(LOG_ENTRIES_STORE).add(entry),
          );
          if (status === 'eaten') {
            await recordLoggedFood(
              database,
              transaction.objectStore(CATALOG_ITEMS_STORE),
              personId,
              input,
              timestamp,
            );
          }
          return toLogEntry(entry);
        },
      );
    },

    createLogEntries(personId, date, items, status = 'eaten') {
      const loggedDate = parseDate(date);
      if (items.length === 0) {
        return Promise.resolve([]);
      }

      const stores =
        status === 'eaten'
          ? [PEOPLE_STORE, LOG_ENTRIES_STORE, CATALOG_ITEMS_STORE]
          : [PEOPLE_STORE, LOG_ENTRIES_STORE];

      return database.write(stores, async (transaction) => {
        await requireActivePerson(
          transaction.objectStore(PEOPLE_STORE),
          personId,
        );

        const logStore = transaction.objectStore(LOG_ENTRIES_STORE);
        const catalogStore =
          status === 'eaten'
            ? transaction.objectStore(CATALOG_ITEMS_STORE)
            : null;
        const entries: StoredLogEntry[] = [];
        const loggedAt = combineDateAndTime(loggedDate, database.now());

        for (const item of items) {
          const timestamp = database.nextTimestamp();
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
          if (catalogStore) {
            await recordLoggedFood(
              database,
              catalogStore,
              personId,
              item,
              timestamp,
            );
          }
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
            calories: input.calories,
            protein: input.protein,
            carbs: input.carbs,
            status,
            ...(loggedAt
              ? { loggedAt, loggedDate: toLoggedDate(loggedAt) }
              : {}),
            updatedAt: timestamp,
          };

          await requestToPromise(store.put(updated));
          if (becomingEaten) {
            await recordLoggedFood(
              database,
              transaction.objectStore(CATALOG_ITEMS_STORE),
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
          await recordLoggedFood(
            database,
            transaction.objectStore(CATALOG_ITEMS_STORE),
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
  };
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
