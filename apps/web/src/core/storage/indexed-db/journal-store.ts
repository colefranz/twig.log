import type { JournalStore } from '../ports';
import { IndexedDbDatabase, LEDGER_STORES } from './database';
import { createJournalReader, createJournalWriter } from './transactions';

export function createJournalStore(database: IndexedDbDatabase): JournalStore {
  return {
    read(work) {
      return database.read(LEDGER_STORES, (transaction) =>
        work(createJournalReader(transaction)),
      );
    },
    write(work) {
      return database.write(LEDGER_STORES, (transaction) =>
        work(createJournalWriter(transaction)),
      );
    },
  };
}
