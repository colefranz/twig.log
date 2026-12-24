import type { JournalStore } from '../ports';
import { LEDGER_STORES, type IndexedDbDatabase } from './database';
import { createJournalReader, createJournalWriter } from './transactions';

export function createJournalStore(database: IndexedDbDatabase): JournalStore {
  return {
    read(work) {
      return database.read(LEDGER_STORES, (stores) =>
        work(createJournalReader(stores)),
      );
    },
    write(work) {
      return database.write(LEDGER_STORES, (stores) =>
        work(createJournalWriter(stores)),
      );
    },
  };
}
