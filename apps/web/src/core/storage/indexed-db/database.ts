import { createUuid } from '../../shared/uuid';

export const DATABASE_NAME = 'branz-calories';
export const DATABASE_VERSION = 2;

export const PEOPLE_STORE = 'people';
export const LOG_ENTRIES_STORE = 'logEntries';
export const CATALOG_ITEMS_STORE = 'catalogItems';
export const SETTINGS_STORE = 'settings';

export const PEOPLE_BY_NAME_INDEX = 'by_name_key';
export const LOG_ENTRIES_BY_PERSON_INDEX = 'by_person';
export const LOG_ENTRIES_BY_PERSON_DATE_INDEX = 'by_person_date';
export const CATALOG_ITEMS_BY_PERSON_INDEX = 'by_person';
export const CATALOG_ITEMS_BY_PERSON_NAME_INDEX = 'by_person_name';

export const LEDGER_STORES = [
  PEOPLE_STORE,
  LOG_ENTRIES_STORE,
  CATALOG_ITEMS_STORE,
] as const;

export interface IndexedDbDatabaseOptions {
  databaseName?: string;
  now?: () => Date;
  createId?: () => string;
  onWrite?: () => void;
}

function openDatabase(databaseName: string): Promise<IDBDatabase> {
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

      if (!database.objectStoreNames.contains(SETTINGS_STORE)) {
        database.createObjectStore(SETTINGS_STORE, { keyPath: 'key' });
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

function transactionDone(transaction: IDBTransaction): Promise<void> {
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

export class IndexedDbDatabase {
  private readonly databaseName: string;
  private readonly clock: () => Date;
  private readonly idFactory: () => string;
  private readonly onWrite?: () => void;
  private databasePromise: Promise<IDBDatabase> | null = null;
  private lastTimestamp = 0;

  constructor(options: IndexedDbDatabaseOptions = {}) {
    this.databaseName = options.databaseName ?? DATABASE_NAME;
    this.clock = options.now ?? (() => new Date());
    this.idFactory = options.createId ?? createUuid;
    this.onWrite = options.onWrite;
  }

  read<T>(
    stores: readonly string[],
    work: (transaction: IDBTransaction) => Promise<T>,
  ): Promise<T> {
    return this.run(stores, 'readonly', work);
  }

  async write<T>(
    stores: readonly string[],
    work: (transaction: IDBTransaction) => Promise<T>,
  ): Promise<T> {
    const result = await this.run(stores, 'readwrite', work);
    this.onWrite?.();
    return result;
  }

  now(): Date {
    return this.clock();
  }

  createId(): string {
    return this.idFactory();
  }

  nextTimestamp(): string {
    const next = Math.max(this.clock().getTime(), this.lastTimestamp + 1);
    this.lastTimestamp = next;
    return new Date(next).toISOString();
  }

  private async run<T>(
    stores: readonly string[],
    mode: IDBTransactionMode,
    work: (transaction: IDBTransaction) => Promise<T>,
  ): Promise<T> {
    const database = await this.getDatabase();
    const transaction = database.transaction([...stores], mode);
    const done = transactionDone(transaction);
    done.catch(() => undefined);

    try {
      const result = await work(transaction);
      await done;
      return result;
    } catch (error) {
      this.abort(transaction);
      throw error;
    }
  }

  private abort(transaction: IDBTransaction): void {
    try {
      transaction.abort();
    } catch {
      return;
    }
  }

  private async getDatabase(): Promise<IDBDatabase> {
    if (!this.databasePromise) {
      this.databasePromise = openDatabase(this.databaseName);
    }
    return this.databasePromise;
  }
}
