import {
  storedCatalogItemSchema,
  storedLogEntrySchema,
  storedPersonSchema,
  type StoredCatalogItem,
  type StoredLogEntry,
  type StoredPerson,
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
  CATALOG_ITEMS_STORE,
  LOG_ENTRIES_BY_PERSON_DATE_INDEX,
  LOG_ENTRIES_BY_PERSON_INDEX,
  LOG_ENTRIES_STORE,
  PEOPLE_BY_NAME_INDEX,
  PEOPLE_STORE,
  requestToPromise,
} from './database';

function parsePerson(record: unknown): StoredPerson {
  return storedPersonSchema.parse(record);
}

function parseLogEntry(record: unknown): StoredLogEntry {
  return storedLogEntrySchema.parse(record);
}

function parseCatalogItem(record: unknown): StoredCatalogItem {
  return storedCatalogItemSchema.parse(record);
}

export function createPeopleReader(transaction: IDBTransaction): PeopleReader {
  const store = transaction.objectStore(PEOPLE_STORE);
  const byName = store.index(PEOPLE_BY_NAME_INDEX);

  return {
    async get(id) {
      const record = await requestToPromise<unknown | undefined>(store.get(id));
      return record === undefined ? null : parsePerson(record);
    },
    async getByNameKey(nameKey) {
      const record = await requestToPromise<unknown | undefined>(
        byName.get(nameKey),
      );
      return record === undefined ? null : parsePerson(record);
    },
    async list() {
      const records = await requestToPromise<unknown[]>(store.getAll());
      return records.map(parsePerson);
    },
  };
}

export function createPeopleWriter(transaction: IDBTransaction): PeopleWriter {
  const store = transaction.objectStore(PEOPLE_STORE);

  return {
    ...createPeopleReader(transaction),
    async put(person) {
      await requestToPromise(store.put(person));
    },
  };
}

export function createLogEntriesReader(
  transaction: IDBTransaction,
): LogEntriesReader {
  const store = transaction.objectStore(LOG_ENTRIES_STORE);
  const byPerson = store.index(LOG_ENTRIES_BY_PERSON_INDEX);
  const byPersonDate = store.index(LOG_ENTRIES_BY_PERSON_DATE_INDEX);

  return {
    async get(id) {
      const record = await requestToPromise<unknown | undefined>(store.get(id));
      return record === undefined ? null : parseLogEntry(record);
    },
    async getByPerson(personId) {
      const records = await requestToPromise<unknown[]>(
        byPerson.getAll(personId),
      );
      return records.map(parseLogEntry);
    },
    async getByPersonDate(personId, date) {
      const records = await requestToPromise<unknown[]>(
        byPersonDate.getAll([personId, date]),
      );
      return records.map(parseLogEntry);
    },
    async getByPersonRange(personId, from, to) {
      const records = await requestToPromise<unknown[]>(
        byPersonDate.getAll(
          IDBKeyRange.bound([personId, from], [personId, to]),
        ),
      );
      return records.map(parseLogEntry);
    },
  };
}

export function createLogEntriesWriter(
  transaction: IDBTransaction,
): LogEntriesWriter {
  const store = transaction.objectStore(LOG_ENTRIES_STORE);

  return {
    ...createLogEntriesReader(transaction),
    async add(entry) {
      await requestToPromise(store.add(entry));
    },
    async put(entry) {
      await requestToPromise(store.put(entry));
    },
  };
}

export function createCatalogReader(
  transaction: IDBTransaction,
): CatalogReader {
  const store = transaction.objectStore(CATALOG_ITEMS_STORE);
  const byPerson = store.index(CATALOG_ITEMS_BY_PERSON_INDEX);
  const byPersonName = store.index(CATALOG_ITEMS_BY_PERSON_NAME_INDEX);

  return {
    async get(id) {
      const record = await requestToPromise<unknown | undefined>(store.get(id));
      return record === undefined ? null : parseCatalogItem(record);
    },
    async getByPerson(personId) {
      const records = await requestToPromise<unknown[]>(
        byPerson.getAll(personId),
      );
      return records.map(parseCatalogItem);
    },
    async getByName(personId, normalizedName) {
      const record = await requestToPromise<unknown | undefined>(
        byPersonName.get([personId, normalizedName]),
      );
      return record === undefined ? null : parseCatalogItem(record);
    },
  };
}

export function createCatalogWriter(
  transaction: IDBTransaction,
): CatalogWriter {
  const store = transaction.objectStore(CATALOG_ITEMS_STORE);

  return {
    ...createCatalogReader(transaction),
    async add(item) {
      await requestToPromise(store.add(item));
    },
    async put(item) {
      await requestToPromise(store.put(item));
    },
  };
}

export function createJournalReader(
  transaction: IDBTransaction,
): JournalReader {
  return {
    people: createPeopleReader(transaction),
    logs: createLogEntriesReader(transaction),
    catalog: createCatalogReader(transaction),
  };
}

export function createJournalWriter(
  transaction: IDBTransaction,
): JournalWriter {
  return {
    people: createPeopleReader(transaction),
    logs: createLogEntriesWriter(transaction),
    catalog: createCatalogWriter(transaction),
  };
}
