import type { PeopleStore } from '../ports';
import {
  LEDGER_STORES,
  PEOPLE_STORE,
  type IndexedDbDatabase,
} from './database';
import {
  createJournalWriter,
  createPeopleReader,
  createPeopleWriter,
} from './transactions';

export function createPeopleStore(database: IndexedDbDatabase): PeopleStore {
  return {
    read(work) {
      return database.read([PEOPLE_STORE], (stores) =>
        work(createPeopleReader(stores)),
      );
    },
    write(work) {
      return database.write(LEDGER_STORES, (stores) =>
        work({
          people: createPeopleWriter(stores),
          journal: createJournalWriter(stores),
        }),
      );
    },
  };
}
