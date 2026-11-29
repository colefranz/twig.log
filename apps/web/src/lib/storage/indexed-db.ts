const DATABASE_VERSION = 1;

export const PEOPLE_STORE = 'people';
export const LOG_ENTRIES_STORE = 'logEntries';
export const CATALOG_ITEMS_STORE = 'catalogItems';

export const PEOPLE_BY_NAME_INDEX = 'by_name_key';
export const LOG_ENTRIES_BY_PERSON_INDEX = 'by_person';
export const LOG_ENTRIES_BY_PERSON_DATE_INDEX = 'by_person_date';
export const CATALOG_ITEMS_BY_PERSON_INDEX = 'by_person';
export const CATALOG_ITEMS_BY_PERSON_NAME_INDEX = 'by_person_name';

export function openDatabase(databaseName: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, DATABASE_VERSION);

    request.onupgradeneeded = () => {
      const database = request.result;

      if (!database.objectStoreNames.contains(PEOPLE_STORE)) {
        const people = database.createObjectStore(PEOPLE_STORE, {
          keyPath: 'id',
        });
        people.createIndex(PEOPLE_BY_NAME_INDEX, 'nameKey', { unique: true });
      }

      if (!database.objectStoreNames.contains(LOG_ENTRIES_STORE)) {
        const logs = database.createObjectStore(LOG_ENTRIES_STORE, {
          keyPath: 'id',
        });
        logs.createIndex(LOG_ENTRIES_BY_PERSON_INDEX, 'personId');
        logs.createIndex(LOG_ENTRIES_BY_PERSON_DATE_INDEX, [
          'personId',
          'loggedDate',
        ]);
      }

      if (!database.objectStoreNames.contains(CATALOG_ITEMS_STORE)) {
        const catalog = database.createObjectStore(CATALOG_ITEMS_STORE, {
          keyPath: 'id',
        });
        catalog.createIndex(CATALOG_ITEMS_BY_PERSON_INDEX, 'personId');
        catalog.createIndex(
          CATALOG_ITEMS_BY_PERSON_NAME_INDEX,
          ['personId', 'normalizedName'],
          { unique: true },
        );
      }
    };

    request.onsuccess = () => {
      const database = request.result;
      database.onversionchange = () => database.close();
      resolve(database);
    };

    request.onerror = () => {
      reject(request.error ?? new Error('Failed to open IndexedDB'));
    };
  });
}

export function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      reject(request.error ?? new Error('IndexedDB request failed'));
    };
  });
}

export function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => {
      reject(transaction.error ?? new Error('IndexedDB transaction failed'));
    };
    transaction.onabort = () => {
      reject(transaction.error ?? new Error('IndexedDB transaction aborted'));
    };
  });
}
