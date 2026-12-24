import type {
  StoredCatalogItem,
  StoredLogEntry,
  StoredPerson,
} from '@branz/contracts';
import type {
  CatalogReader,
  CatalogWriter,
  JournalReader,
  JournalWriter,
  LogEntriesReader,
  LogEntriesWriter,
  PeopleReader,
  PeopleWriter,
} from '../ports';
import {
  CATALOG_ITEMS_BY_PERSON_INDEX,
  CATALOG_ITEMS_BY_PERSON_NAME_INDEX,
  LOG_ENTRIES_BY_PERSON_DATE_INDEX,
  LOG_ENTRIES_BY_PERSON_INDEX,
  PEOPLE_BY_NAME_INDEX,
  type LedgerStoreHandles,
} from './database';

export function createPeopleReader(
  stores: Pick<LedgerStoreHandles, 'people'>,
): PeopleReader {
  return {
    get: (id) => stores.people.get(id),
    getByNameKey: (nameKey) =>
      stores.people.getByIndex(PEOPLE_BY_NAME_INDEX, nameKey),
    list: () => stores.people.getAll(),
  };
}

export function createPeopleWriter(
  stores: Pick<LedgerStoreHandles, 'people'>,
): PeopleWriter {
  return {
    ...createPeopleReader(stores),
    async put(person: StoredPerson) {
      await stores.people.put(person);
    },
  };
}

export function createLogEntriesReader(
  stores: Pick<LedgerStoreHandles, 'logEntries'>,
): LogEntriesReader {
  return {
    get: (id) => stores.logEntries.get(id),
    getByPerson: (personId) =>
      stores.logEntries.getAllByIndex(LOG_ENTRIES_BY_PERSON_INDEX, personId),
    getByPersonDate: (personId, date) =>
      stores.logEntries.getAllByIndex(LOG_ENTRIES_BY_PERSON_DATE_INDEX, [
        personId,
        date,
      ]),
    getByPersonRange: (personId, from, to) =>
      stores.logEntries.getAllByIndex(
        LOG_ENTRIES_BY_PERSON_DATE_INDEX,
        IDBKeyRange.bound([personId, from], [personId, to]),
      ),
  };
}

export function createLogEntriesWriter(
  stores: Pick<LedgerStoreHandles, 'logEntries'>,
): LogEntriesWriter {
  return {
    ...createLogEntriesReader(stores),
    async add(entry: StoredLogEntry) {
      await stores.logEntries.add(entry);
    },
    async put(entry: StoredLogEntry) {
      await stores.logEntries.put(entry);
    },
  };
}

export function createCatalogReader(
  stores: Pick<LedgerStoreHandles, 'catalogItems'>,
): CatalogReader {
  return {
    get: (id) => stores.catalogItems.get(id),
    getByPerson: (personId) =>
      stores.catalogItems.getAllByIndex(
        CATALOG_ITEMS_BY_PERSON_INDEX,
        personId,
      ),
    getByName: (personId, normalizedName) =>
      stores.catalogItems.getByIndex(CATALOG_ITEMS_BY_PERSON_NAME_INDEX, [
        personId,
        normalizedName,
      ]),
  };
}

export function createCatalogWriter(
  stores: Pick<LedgerStoreHandles, 'catalogItems'>,
): CatalogWriter {
  return {
    ...createCatalogReader(stores),
    async add(item: StoredCatalogItem) {
      await stores.catalogItems.add(item);
    },
    async put(item: StoredCatalogItem) {
      await stores.catalogItems.put(item);
    },
  };
}

export function createJournalReader(stores: LedgerStoreHandles): JournalReader {
  return {
    people: createPeopleReader(stores),
    logs: createLogEntriesReader(stores),
    catalog: createCatalogReader(stores),
  };
}

export function createJournalWriter(stores: LedgerStoreHandles): JournalWriter {
  return {
    people: createPeopleReader(stores),
    logs: createLogEntriesWriter(stores),
    catalog: createCatalogWriter(stores),
  };
}
