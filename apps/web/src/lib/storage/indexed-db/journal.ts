import { pickTargets } from '@branz/contracts';
import { createJournal as createCoreJournal } from '../../../core/journal';
import { createPeople } from '../../../core/people';
import { createJournalStore } from '../../../core/storage/indexed-db/journal-store';
import { createPeopleStore } from '../../../core/storage/indexed-db/people-store';
import { createStorageClock } from '../../../core/storage/indexed-db/storage';
import type { CatalogStorage, LogEntriesStorage } from '../storage-adapter';
import type { IndexedDbDatabase } from '../../../core/storage/indexed-db/database';

export type JournalStorage = LogEntriesStorage & CatalogStorage;

export function createJournal(database: IndexedDbDatabase): JournalStorage {
  const clock = createStorageClock(database);
  const journal = createCoreJournal({
    journal: createJournalStore(database),
    clock,
  });
  const people = createPeople({
    people: createPeopleStore(database),
    clock,
  });

  return {
    async getDailyMeals(personId, date) {
      const day = await journal.day(personId, date);
      const person = await people.get(personId);
      if (!person) {
        throw new Error('User not found');
      }

      return {
        ...day,
        targets: pickTargets(person),
        nutrientStates: person.nutrientStates,
      };
    },

    listLogEntries: (personId, from, to) => journal.range(personId, from, to),
    createLogEntry: (personId, input) => journal.log(personId, input),
    createLogEntries: (personId, date, items, status) =>
      journal.logMany(personId, date, items, status),
    updateLogEntry: (personId, id, input) => journal.edit(personId, id, input),
    markLogEntryEaten: (personId, id) => journal.markEaten(personId, id),
    deleteLogEntry: (personId, id) => journal.delete(personId, id),
    listCatalogItems: (personId) => journal.catalog(personId),
    markCatalogItemRecent: (personId, id) =>
      journal.markCatalogItemRecent(personId, id),
    createCatalogItem: (personId, input) =>
      journal.createCatalogItem(personId, input),
    updateCatalogItem: (personId, id, input) =>
      journal.updateCatalogItem(personId, id, input),
    setCatalogFavorite: (personId, id, isFavorite) =>
      journal.setCatalogFavorite(personId, id, isFavorite),
    deleteCatalogItem: (personId, id) =>
      journal.deleteCatalogItem(personId, id),
    quickLogCatalogItems: (personId, input) =>
      journal.quickLog(personId, input),
  };
}
