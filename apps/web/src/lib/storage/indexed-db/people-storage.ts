import { createPeople } from '../../../core/people';
import { createPeopleStore } from '../../../core/storage/indexed-db/people-store';
import { createStorageClock } from '../../../core/storage/indexed-db/storage';
import type { PeopleStorage } from '../storage-adapter';
import type { IndexedDbDatabase } from '../../../core/storage/indexed-db/database';

export function createPeopleStorage(
  database: IndexedDbDatabase,
): PeopleStorage {
  const people = createPeople({
    people: createPeopleStore(database),
    clock: createStorageClock(database),
  });

  return {
    listPeople: () => people.list(),
    findPersonByName: (name) => people.findByName(name),
    createPerson: (input) => people.create(input),
    updatePerson: (personId, input) => people.rename(personId, input),
    updateNutrientSettings: (personId, input) =>
      people.updateSettings(personId, input),
    deletePerson: (personId) => people.delete(personId),
  };
}
