import type { PeopleStore } from '../ports';
import { IndexedDbDatabase, LEDGER_STORES, PEOPLE_STORE } from './database';
import {
  createJournalWriter,
  createPeopleReader,
  createPeopleWriter,
} from './transactions';

export function createPeopleStore(database: IndexedDbDatabase): PeopleStore {
  return {
    read(work) {
      return database.read([PEOPLE_STORE], (transaction) =>
        work(createPeopleReader(transaction)),
      );
    },
    write(work) {
      return database.write(LEDGER_STORES, (transaction) =>
        work({
          people: createPeopleWriter(transaction),
          journal: createJournalWriter(transaction),
        }),
      );
    },
  };
}
