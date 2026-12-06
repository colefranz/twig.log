import {
  defaultNutrientOrder,
  defaultNutrientStates,
  defaultNutrientTargets,
  pickTargetFields,
  storedPersonSchema,
  toTargetFields,
  type StoredPerson,
} from '@branz/contracts';
import type { PeopleStorage } from '../storage-adapter';
import {
  CATALOG_ITEMS_STORE,
  LOG_ENTRIES_STORE,
  PEOPLE_BY_NAME_INDEX,
  PEOPLE_STORE,
  requestToPromise,
  type IndexedDbDatabase,
} from './database';
import { tombstoneJournalForPerson } from './journal';
import { normalizeName, requireActivePerson, toPersonSummary } from './records';

export function createPeopleStorage(
  database: IndexedDbDatabase,
): PeopleStorage {
  return {
    listPeople() {
      return database.read([PEOPLE_STORE], async (transaction) => {
        const records = await requestToPromise<unknown[]>(
          transaction.objectStore(PEOPLE_STORE).getAll(),
        );

        return records
          .map((record) => storedPersonSchema.parse(record))
          .filter((person) => person.deletedAt === null)
          .map(toPersonSummary)
          .sort((left, right) => left.name.localeCompare(right.name));
      });
    },

    findPersonByName(name) {
      const nameKey = normalizeName(name);
      if (!nameKey) {
        return Promise.resolve(null);
      }

      return database.read([PEOPLE_STORE], async (transaction) => {
        const record = await requestToPromise<unknown | undefined>(
          transaction
            .objectStore(PEOPLE_STORE)
            .index(PEOPLE_BY_NAME_INDEX)
            .get(nameKey),
        );
        if (!record) {
          return null;
        }

        const person = storedPersonSchema.parse(record);
        return person.deletedAt === null ? toPersonSummary(person) : null;
      });
    },

    createPerson(input) {
      const name = input.name.trim();
      const nameKey = normalizeName(name);

      return database.write([PEOPLE_STORE], async (transaction) => {
        const store = transaction.objectStore(PEOPLE_STORE);
        const existingRecord = await requestToPromise<unknown | undefined>(
          store.index(PEOPLE_BY_NAME_INDEX).get(nameKey),
        );
        const timestamp = database.nextTimestamp();

        if (existingRecord) {
          const existing = storedPersonSchema.parse(existingRecord);
          if (existing.deletedAt === null) {
            throw new Error(`User "${name}" already exists`);
          }

          const revived: StoredPerson = {
            ...existing,
            name,
            nameKey,
            ...toTargetFields(defaultNutrientTargets()),
            nutrientStates: defaultNutrientStates(),
            nutrientOrder: defaultNutrientOrder(),
            nutritionProfile: null,
            createdAt: timestamp,
            updatedAt: timestamp,
            deletedAt: null,
          };
          await requestToPromise(store.put(revived));
          return toPersonSummary(revived);
        }

        const person: StoredPerson = {
          id: database.createId(),
          name,
          nameKey,
          ...toTargetFields(defaultNutrientTargets()),
          nutrientStates: defaultNutrientStates(),
          nutrientOrder: defaultNutrientOrder(),
          nutritionProfile: null,
          createdAt: timestamp,
          updatedAt: timestamp,
          deletedAt: null,
        };

        await requestToPromise(store.add(person));
        return toPersonSummary(person);
      });
    },

    updatePerson(personId, input) {
      const name = input.name.trim();
      const nameKey = normalizeName(name);

      return database.write([PEOPLE_STORE], async (transaction) => {
        const store = transaction.objectStore(PEOPLE_STORE);
        const person = await requireActivePerson(store, personId);
        const conflict = await requestToPromise<unknown | undefined>(
          store.index(PEOPLE_BY_NAME_INDEX).get(nameKey),
        );

        if (conflict) {
          const existing = storedPersonSchema.parse(conflict);
          if (existing.id !== personId) {
            throw new Error(`User "${name}" already exists`);
          }
        }

        const updated: StoredPerson = {
          ...person,
          name,
          nameKey,
          updatedAt: database.nextTimestamp(),
        };

        await requestToPromise(store.put(updated));
        return toPersonSummary(updated);
      });
    },

    updateNutrientSettings(personId, input) {
      return database.write([PEOPLE_STORE], async (transaction) => {
        const store = transaction.objectStore(PEOPLE_STORE);
        const person = await requireActivePerson(store, personId);

        const updated: StoredPerson = {
          ...person,
          ...pickTargetFields(input),
          nutrientStates: input.nutrientStates
            ? { ...person.nutrientStates, ...input.nutrientStates }
            : person.nutrientStates,
          nutrientOrder: input.nutrientOrder ?? person.nutrientOrder,
          nutritionProfile:
            input.nutritionProfile === undefined
              ? person.nutritionProfile
              : input.nutritionProfile || null,
          updatedAt: database.nextTimestamp(),
        };

        await requestToPromise(store.put(updated));
        return toPersonSummary(updated);
      });
    },

    updateNutritionProfile(personId, profileText) {
      return database.write([PEOPLE_STORE], async (transaction) => {
        const store = transaction.objectStore(PEOPLE_STORE);
        const person = await requireActivePerson(store, personId);

        const updated: StoredPerson = {
          ...person,
          nutritionProfile: profileText.trim() || null,
          updatedAt: database.nextTimestamp(),
        };

        await requestToPromise(store.put(updated));
        return toPersonSummary(updated);
      });
    },

    deletePerson(personId) {
      return database.write(
        [PEOPLE_STORE, LOG_ENTRIES_STORE, CATALOG_ITEMS_STORE],
        async (transaction) => {
          const people = transaction.objectStore(PEOPLE_STORE);
          const record = await requestToPromise<unknown | undefined>(
            people.get(personId),
          );
          if (!record) {
            throw new Error('User not found');
          }

          const person = storedPersonSchema.parse(record);
          if (person.deletedAt !== null) {
            return;
          }

          const timestamp = database.nextTimestamp();
          await tombstoneJournalForPerson(transaction, personId, timestamp);
          await requestToPromise(
            people.put({
              ...person,
              updatedAt: timestamp,
              deletedAt: timestamp,
            }),
          );
        },
      );
    },
  };
}
