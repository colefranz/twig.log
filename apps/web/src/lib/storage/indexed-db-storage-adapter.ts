import {
  dateParamSchema,
  STORAGE_SNAPSHOT_VERSION,
  storageSnapshotSchema,
  storedCatalogItemSchema,
  storedLogEntrySchema,
  storedPersonSchema,
  type CatalogItem,
  type CreateCatalogItemInput,
  type CreateLogEntryInput,
  type CreatePersonInput,
  type DailyMealsResponse,
  type LogEntry,
  type MacroEntryInput,
  type MacroTotals,
  type PersonSummary,
  type QuickLogCatalogItemsInput,
  type StorageSnapshot,
  type StoredCatalogItem,
  type StoredLogEntry,
  type StoredPerson,
  type UpdateCatalogItemInput,
  type UpdateLogEntryInput,
  type UpdateTargetsInput,
} from '@branz/contracts';
import dayjs from 'dayjs';
import {
  CATALOG_ITEMS_BY_PERSON_INDEX,
  CATALOG_ITEMS_BY_PERSON_NAME_INDEX,
  CATALOG_ITEMS_STORE,
  LOG_ENTRIES_BY_PERSON_DATE_INDEX,
  LOG_ENTRIES_BY_PERSON_INDEX,
  LOG_ENTRIES_STORE,
  PEOPLE_BY_NAME_INDEX,
  PEOPLE_STORE,
  openDatabase,
  requestToPromise,
  transactionDone,
} from './indexed-db';
import type { StorageAdapter } from './storage-adapter';
import { createUuid } from '../uuid';

const DEFAULT_TARGETS = {
  targetCalories: 2200,
  targetProtein: 160,
  targetCarbs: 220,
} as const;

const DEFAULT_DATABASE_NAME = 'branz-calories';

const QUICK_ADD_CATALOG_LIMIT = 6;

export interface IndexedDbStorageAdapterOptions {
  databaseName?: string;
  now?: () => Date;
  createId?: () => string;
}

function normalizeName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

function parseDate(date: string): string {
  const parsed = dateParamSchema.safeParse(date);
  if (!parsed.success) {
    throw new Error('Invalid date format. Expected YYYY-MM-DD');
  }
  return parsed.data;
}

function toLoggedDate(loggedAt: string): string {
  return dayjs(loggedAt).format('YYYY-MM-DD');
}

function combineDateAndTime(date: string, now: Date): string {
  return dayjs(`${date}T${dayjs(now).format('HH:mm:ss')}`).toISOString();
}

function toPersonSummary(person: StoredPerson): PersonSummary {
  return {
    id: person.id,
    name: person.name,
    targetCalories: person.targetCalories,
    targetProtein: person.targetProtein,
    targetCarbs: person.targetCarbs,
    macroProfile: person.macroProfile,
  };
}

function toLogEntry(entry: StoredLogEntry): LogEntry {
  return {
    id: entry.id,
    personId: entry.personId,
    loggedDate: entry.loggedDate,
    loggedAt: entry.loggedAt ?? entry.createdAt,
    name: entry.name,
    calories: entry.calories,
    protein: entry.protein,
    carbs: entry.carbs,
    createdAt: entry.createdAt,
  };
}

function toCatalogItem(item: StoredCatalogItem): CatalogItem {
  return {
    id: item.id,
    personId: item.personId,
    name: item.name,
    calories: item.calories,
    protein: item.protein,
    carbs: item.carbs,
    isFavorite: item.isFavorite,
    logCount: item.logCount,
    lastLoggedAt: item.lastLoggedAt,
  };
}

function sumTotals(entries: LogEntry[]): MacroTotals {
  return entries.reduce<MacroTotals>(
    (totals, entry) => ({
      calories: totals.calories + entry.calories,
      protein: totals.protein + entry.protein,
      carbs: totals.carbs + entry.carbs,
    }),
    { calories: 0, protein: 0, carbs: 0 },
  );
}

function startTransaction(
  database: IDBDatabase,
  stores: string[],
  mode: IDBTransactionMode,
): { transaction: IDBTransaction; done: Promise<void> } {
  const transaction = database.transaction(stores, mode);
  const done = transactionDone(transaction);
  done.catch(() => undefined);
  return { transaction, done };
}

export class IndexedDbStorageAdapter implements StorageAdapter {
  private readonly databaseName: string;
  private readonly now: () => Date;
  private readonly createId: () => string;
  private databasePromise: Promise<IDBDatabase> | null = null;
  private lastTimestamp = 0;

  constructor(options: IndexedDbStorageAdapterOptions = {}) {
    this.databaseName = options.databaseName ?? DEFAULT_DATABASE_NAME;
    this.now = options.now ?? (() => new Date());
    this.createId = options.createId ?? createUuid;
  }

  async listPeople(): Promise<PersonSummary[]> {
    const database = await this.getDatabase();
    const { transaction, done } = startTransaction(
      database,
      [PEOPLE_STORE],
      'readonly',
    );
    const records = await requestToPromise<unknown[]>(
      transaction.objectStore(PEOPLE_STORE).getAll(),
    );
    await done;

    return records
      .map((record) => storedPersonSchema.parse(record))
      .filter((person) => person.deletedAt === null)
      .map(toPersonSummary)
      .sort((left, right) => left.name.localeCompare(right.name));
  }

  async findPersonByName(name: string): Promise<PersonSummary | null> {
    const nameKey = normalizeName(name);
    if (!nameKey) {
      return null;
    }

    const database = await this.getDatabase();
    const { transaction, done } = startTransaction(
      database,
      [PEOPLE_STORE],
      'readonly',
    );
    const record = await requestToPromise<unknown | undefined>(
      transaction
        .objectStore(PEOPLE_STORE)
        .index(PEOPLE_BY_NAME_INDEX)
        .get(nameKey),
    );
    await done;

    if (!record) {
      return null;
    }
    const person = storedPersonSchema.parse(record);
    return person.deletedAt === null ? toPersonSummary(person) : null;
  }

  async createPerson(input: CreatePersonInput): Promise<PersonSummary> {
    const name = input.name.trim();
    const nameKey = normalizeName(name);
    const database = await this.getDatabase();
    const { transaction, done } = startTransaction(
      database,
      [PEOPLE_STORE],
      'readwrite',
    );
    const store = transaction.objectStore(PEOPLE_STORE);
    const existingRecord = await requestToPromise<unknown | undefined>(
      store.index(PEOPLE_BY_NAME_INDEX).get(nameKey),
    );
    const timestamp = this.nextTimestamp();

    if (existingRecord) {
      const existing = storedPersonSchema.parse(existingRecord);
      if (existing.deletedAt === null) {
        await done;
        throw new Error(`User "${name}" already exists`);
      }

      const revived: StoredPerson = {
        ...existing,
        name,
        nameKey,
        ...DEFAULT_TARGETS,
        macroProfile: null,
        createdAt: timestamp,
        updatedAt: timestamp,
        deletedAt: null,
      };
      await requestToPromise(store.put(revived));
      await done;
      return toPersonSummary(revived);
    }

    const person: StoredPerson = {
      id: this.createId(),
      name,
      nameKey,
      ...DEFAULT_TARGETS,
      macroProfile: null,
      createdAt: timestamp,
      updatedAt: timestamp,
      deletedAt: null,
    };

    await requestToPromise(store.add(person));
    await done;
    return toPersonSummary(person);
  }

  async updateTargets(
    personId: string,
    input: UpdateTargetsInput,
  ): Promise<PersonSummary> {
    const database = await this.getDatabase();
    const { transaction, done } = startTransaction(
      database,
      [PEOPLE_STORE],
      'readwrite',
    );
    const store = transaction.objectStore(PEOPLE_STORE);
    const record = await requestToPromise<unknown | undefined>(
      store.get(personId),
    );
    if (!record) {
      await done;
      throw new Error('User not found');
    }

    const person = storedPersonSchema.parse(record);
    if (person.deletedAt !== null) {
      await done;
      throw new Error('User not found');
    }

    const updated: StoredPerson = {
      ...person,
      targetCalories: input.targetCalories,
      targetProtein: input.targetProtein,
      targetCarbs: input.targetCarbs,
      macroProfile:
        input.macroProfile === undefined
          ? person.macroProfile
          : input.macroProfile || null,
      updatedAt: this.nextTimestamp(),
    };

    await requestToPromise(store.put(updated));
    await done;
    return toPersonSummary(updated);
  }

  async updateMacroProfile(
    personId: string,
    profileText: string,
  ): Promise<PersonSummary> {
    const database = await this.getDatabase();
    const { transaction, done } = startTransaction(
      database,
      [PEOPLE_STORE],
      'readwrite',
    );
    const store = transaction.objectStore(PEOPLE_STORE);
    const record = await requestToPromise<unknown | undefined>(
      store.get(personId),
    );
    if (!record) {
      await done;
      throw new Error('User not found');
    }

    const person = storedPersonSchema.parse(record);
    if (person.deletedAt !== null) {
      await done;
      throw new Error('User not found');
    }

    const updated: StoredPerson = {
      ...person,
      macroProfile: profileText.trim() || null,
      updatedAt: this.nextTimestamp(),
    };

    await requestToPromise(store.put(updated));
    await done;
    return toPersonSummary(updated);
  }

  async deletePerson(personId: string): Promise<void> {
    const database = await this.getDatabase();
    const { transaction, done } = startTransaction(
      database,
      [PEOPLE_STORE, LOG_ENTRIES_STORE, CATALOG_ITEMS_STORE],
      'readwrite',
    );
    const people = transaction.objectStore(PEOPLE_STORE);
    const logs = transaction.objectStore(LOG_ENTRIES_STORE);
    const catalog = transaction.objectStore(CATALOG_ITEMS_STORE);
    const personRecord = await requestToPromise<unknown | undefined>(
      people.get(personId),
    );
    if (!personRecord) {
      await done;
      throw new Error('User not found');
    }

    const person = storedPersonSchema.parse(personRecord);
    if (person.deletedAt !== null) {
      await done;
      return;
    }

    const [logRecords, catalogRecords] = await Promise.all([
      requestToPromise<unknown[]>(
        logs.index(LOG_ENTRIES_BY_PERSON_INDEX).getAll(personId),
      ),
      requestToPromise<unknown[]>(
        catalog.index(CATALOG_ITEMS_BY_PERSON_INDEX).getAll(personId),
      ),
    ]);

    const timestamp = this.nextTimestamp();
    await Promise.all([
      ...logRecords.map((record) => {
        const entry = storedLogEntrySchema.parse(record);
        return requestToPromise(
          logs.put({
            ...entry,
            updatedAt: timestamp,
            deletedAt: timestamp,
          }),
        );
      }),
      ...catalogRecords.map((record) => {
        const item = storedCatalogItemSchema.parse(record);
        return requestToPromise(
          catalog.put({
            ...item,
            updatedAt: timestamp,
            deletedAt: timestamp,
          }),
        );
      }),
      requestToPromise(
        people.put({ ...person, updatedAt: timestamp, deletedAt: timestamp }),
      ),
    ]);
    await done;
  }

  async getDailyMeals(
    personId: string,
    date: string,
  ): Promise<DailyMealsResponse> {
    const loggedDate = parseDate(date);
    const database = await this.getDatabase();
    const { transaction, done } = startTransaction(
      database,
      [PEOPLE_STORE, LOG_ENTRIES_STORE],
      'readonly',
    );
    const personRecord = await requestToPromise<unknown | undefined>(
      transaction.objectStore(PEOPLE_STORE).get(personId),
    );
    if (!personRecord) {
      await done;
      throw new Error('User not found');
    }

    const logRecords = await requestToPromise<unknown[]>(
      transaction
        .objectStore(LOG_ENTRIES_STORE)
        .index(LOG_ENTRIES_BY_PERSON_DATE_INDEX)
        .getAll([personId, loggedDate]),
    );
    await done;

    const person = storedPersonSchema.parse(personRecord);
    if (person.deletedAt !== null) {
      throw new Error('User not found');
    }
    const entries = logRecords
      .map((record) => storedLogEntrySchema.parse(record))
      .filter((entry) => entry.deletedAt === null)
      .sort(
        (left, right) =>
          (left.loggedAt ?? left.createdAt).localeCompare(
            right.loggedAt ?? right.createdAt,
          ) || left.createdAt.localeCompare(right.createdAt),
      )
      .map(toLogEntry);

    return {
      entries,
      totals: sumTotals(entries),
      targets: {
        calories: person.targetCalories,
        protein: person.targetProtein,
        carbs: person.targetCarbs,
      },
    };
  }

  async createLogEntry(
    personId: string,
    input: CreateLogEntryInput,
  ): Promise<LogEntry> {
    const date = parseDate(input.date);
    const loggedAt = input.loggedAt ?? combineDateAndTime(date, this.now());
    const loggedDate = input.loggedAt ? toLoggedDate(input.loggedAt) : date;
    const database = await this.getDatabase();
    const { transaction, done } = startTransaction(
      database,
      [PEOPLE_STORE, LOG_ENTRIES_STORE, CATALOG_ITEMS_STORE],
      'readwrite',
    );
    const personRecord = await requestToPromise<unknown | undefined>(
      transaction.objectStore(PEOPLE_STORE).get(personId),
    );
    if (!personRecord) {
      await done;
      throw new Error('User not found');
    }
    if (storedPersonSchema.parse(personRecord).deletedAt !== null) {
      await done;
      throw new Error('User not found');
    }

    const timestamp = this.nextTimestamp();
    const entry: StoredLogEntry = {
      id: this.createId(),
      personId,
      loggedDate,
      loggedAt,
      name: input.name.trim(),
      calories: input.calories,
      protein: input.protein,
      carbs: input.carbs,
      createdAt: timestamp,
      updatedAt: timestamp,
      deletedAt: null,
    };

    await requestToPromise(
      transaction.objectStore(LOG_ENTRIES_STORE).add(entry),
    );
    await this.recordCatalogItem(
      transaction.objectStore(CATALOG_ITEMS_STORE),
      personId,
      entry,
      timestamp,
    );
    await done;
    return toLogEntry(entry);
  }

  async createLogEntries(
    personId: string,
    date: string,
    items: MacroEntryInput[],
  ): Promise<LogEntry[]> {
    const loggedDate = parseDate(date);
    if (items.length === 0) {
      return [];
    }

    const database = await this.getDatabase();
    const { transaction, done } = startTransaction(
      database,
      [PEOPLE_STORE, LOG_ENTRIES_STORE, CATALOG_ITEMS_STORE],
      'readwrite',
    );
    const personRecord = await requestToPromise<unknown | undefined>(
      transaction.objectStore(PEOPLE_STORE).get(personId),
    );
    if (!personRecord) {
      await done;
      throw new Error('User not found');
    }
    if (storedPersonSchema.parse(personRecord).deletedAt !== null) {
      await done;
      throw new Error('User not found');
    }

    const logStore = transaction.objectStore(LOG_ENTRIES_STORE);
    const catalogStore = transaction.objectStore(CATALOG_ITEMS_STORE);
    const entries: StoredLogEntry[] = [];
    const loggedAt = combineDateAndTime(loggedDate, this.now());

    for (const item of items) {
      const timestamp = this.nextTimestamp();
      const entry: StoredLogEntry = {
        id: this.createId(),
        personId,
        loggedDate,
        loggedAt,
        name: item.name.trim(),
        calories: item.calories,
        protein: item.protein,
        carbs: item.carbs,
        createdAt: timestamp,
        updatedAt: timestamp,
        deletedAt: null,
      };
      entries.push(entry);
      await requestToPromise(logStore.add(entry));
      await this.recordCatalogItem(catalogStore, personId, item, timestamp);
    }

    await done;
    return entries.map(toLogEntry);
  }

  async updateLogEntry(
    personId: string,
    id: string,
    input: UpdateLogEntryInput,
  ): Promise<LogEntry> {
    const database = await this.getDatabase();
    const { transaction, done } = startTransaction(
      database,
      [LOG_ENTRIES_STORE],
      'readwrite',
    );
    const store = transaction.objectStore(LOG_ENTRIES_STORE);
    const record = await requestToPromise<unknown | undefined>(store.get(id));
    if (!record) {
      await done;
      throw new Error('Log entry not found');
    }

    const entry = storedLogEntrySchema.parse(record);
    if (entry.personId !== personId || entry.deletedAt !== null) {
      await done;
      throw new Error('Log entry not found');
    }

    const updated: StoredLogEntry = {
      ...entry,
      name: input.name.trim(),
      calories: input.calories,
      protein: input.protein,
      carbs: input.carbs,
      ...(input.loggedAt
        ? {
            loggedAt: input.loggedAt,
            loggedDate: toLoggedDate(input.loggedAt),
          }
        : {}),
      updatedAt: this.nextTimestamp(),
    };

    await requestToPromise(store.put(updated));
    await done;
    return toLogEntry(updated);
  }

  async deleteLogEntry(personId: string, id: string): Promise<void> {
    const database = await this.getDatabase();
    const { transaction, done } = startTransaction(
      database,
      [LOG_ENTRIES_STORE],
      'readwrite',
    );
    const store = transaction.objectStore(LOG_ENTRIES_STORE);
    const record = await requestToPromise<unknown | undefined>(store.get(id));
    if (!record) {
      await done;
      throw new Error('Log entry not found');
    }

    const entry = storedLogEntrySchema.parse(record);
    if (entry.personId !== personId) {
      await done;
      throw new Error('Log entry not found');
    }
    if (entry.deletedAt !== null) {
      await done;
      return;
    }

    const timestamp = this.nextTimestamp();
    await requestToPromise(
      store.put({ ...entry, updatedAt: timestamp, deletedAt: timestamp }),
    );
    await done;
  }

  async listCatalogItems(personId: string): Promise<CatalogItem[]> {
    const items = await this.readCatalogItems(personId);
    return items
      .sort(
        (left, right) =>
          Number(right.isFavorite) - Number(left.isFavorite) ||
          right.logCount - left.logCount ||
          left.name.localeCompare(right.name),
      )
      .map(toCatalogItem);
  }

  async listQuickAddChips(personId: string): Promise<CatalogItem[]> {
    const items = await this.readCatalogItems(personId);
    const sorted = items.sort(
      (left, right) =>
        Number(right.isFavorite) - Number(left.isFavorite) ||
        right.logCount - left.logCount ||
        right.lastLoggedAt.localeCompare(left.lastLoggedAt),
    );
    const favorites = sorted.filter((item) => item.isFavorite);
    const others = sorted.filter((item) => !item.isFavorite);
    const otherLimit = Math.max(0, QUICK_ADD_CATALOG_LIMIT - favorites.length);

    return [...favorites, ...others.slice(0, otherLimit)].map(toCatalogItem);
  }

  async createCatalogItem(
    personId: string,
    input: CreateCatalogItemInput,
  ): Promise<CatalogItem> {
    const name = input.name.trim();
    const normalizedName = normalizeName(name);
    const database = await this.getDatabase();
    const { transaction, done } = startTransaction(
      database,
      [CATALOG_ITEMS_STORE],
      'readwrite',
    );
    const store = transaction.objectStore(CATALOG_ITEMS_STORE);
    const existingRecord = await requestToPromise<unknown | undefined>(
      store
        .index(CATALOG_ITEMS_BY_PERSON_NAME_INDEX)
        .get([personId, normalizedName]),
    );
    const timestamp = this.nextTimestamp();

    if (existingRecord) {
      const existing = storedCatalogItemSchema.parse(existingRecord);
      if (existing.deletedAt === null) {
        await done;
        throw new Error(`CatalogItem "${name}" already exists`);
      }

      const revived: StoredCatalogItem = {
        ...existing,
        name,
        normalizedName,
        calories: input.calories,
        protein: input.protein,
        carbs: input.carbs,
        isFavorite: false,
        logCount: 0,
        lastLoggedAt: timestamp,
        createdAt: timestamp,
        updatedAt: timestamp,
        deletedAt: null,
      };
      await requestToPromise(store.put(revived));
      await done;
      return toCatalogItem(revived);
    }

    const item: StoredCatalogItem = {
      id: this.createId(),
      personId,
      name,
      normalizedName,
      calories: input.calories,
      protein: input.protein,
      carbs: input.carbs,
      isFavorite: false,
      logCount: 0,
      lastLoggedAt: timestamp,
      createdAt: timestamp,
      updatedAt: timestamp,
      deletedAt: null,
    };

    await requestToPromise(store.add(item));
    await done;
    return toCatalogItem(item);
  }

  async updateCatalogItem(
    personId: string,
    id: string,
    input: UpdateCatalogItemInput,
  ): Promise<CatalogItem> {
    const name = input.name.trim();
    const normalizedName = normalizeName(name);
    const database = await this.getDatabase();
    const { transaction, done } = startTransaction(
      database,
      [CATALOG_ITEMS_STORE],
      'readwrite',
    );
    const store = transaction.objectStore(CATALOG_ITEMS_STORE);
    const record = await requestToPromise<unknown | undefined>(store.get(id));
    if (!record) {
      await done;
      throw new Error('Catalog item not found');
    }

    const item = storedCatalogItemSchema.parse(record);
    if (item.personId !== personId || item.deletedAt !== null) {
      await done;
      throw new Error('Catalog item not found');
    }

    if (normalizedName !== item.normalizedName) {
      const existing = await requestToPromise<unknown | undefined>(
        store
          .index(CATALOG_ITEMS_BY_PERSON_NAME_INDEX)
          .get([personId, normalizedName]),
      );
      if (existing) {
        await done;
        throw new Error(`CatalogItem "${name}" already exists`);
      }
    }

    const updated: StoredCatalogItem = {
      ...item,
      name,
      normalizedName,
      calories: input.calories,
      protein: input.protein,
      carbs: input.carbs,
      updatedAt: this.nextTimestamp(),
    };

    await requestToPromise(store.put(updated));
    await done;
    return toCatalogItem(updated);
  }

  async setCatalogFavorite(
    personId: string,
    id: string,
    isFavorite: boolean,
  ): Promise<CatalogItem> {
    const database = await this.getDatabase();
    const { transaction, done } = startTransaction(
      database,
      [CATALOG_ITEMS_STORE],
      'readwrite',
    );
    const store = transaction.objectStore(CATALOG_ITEMS_STORE);
    const record = await requestToPromise<unknown | undefined>(store.get(id));
    if (!record) {
      await done;
      throw new Error('Catalog item not found');
    }

    const item = storedCatalogItemSchema.parse(record);
    if (item.personId !== personId || item.deletedAt !== null) {
      await done;
      throw new Error('Catalog item not found');
    }

    const updated: StoredCatalogItem = {
      ...item,
      isFavorite,
      updatedAt: this.nextTimestamp(),
    };

    await requestToPromise(store.put(updated));
    await done;
    return toCatalogItem(updated);
  }

  async deleteCatalogItem(personId: string, id: string): Promise<void> {
    const database = await this.getDatabase();
    const { transaction, done } = startTransaction(
      database,
      [CATALOG_ITEMS_STORE],
      'readwrite',
    );
    const store = transaction.objectStore(CATALOG_ITEMS_STORE);
    const record = await requestToPromise<unknown | undefined>(store.get(id));
    if (!record) {
      await done;
      throw new Error('Catalog item not found');
    }

    const item = storedCatalogItemSchema.parse(record);
    if (item.personId !== personId) {
      await done;
      throw new Error('Catalog item not found');
    }
    if (item.deletedAt !== null) {
      await done;
      return;
    }

    const timestamp = this.nextTimestamp();
    await requestToPromise(
      store.put({ ...item, updatedAt: timestamp, deletedAt: timestamp }),
    );
    await done;
  }

  async quickLogCatalogItems(
    personId: string,
    input: QuickLogCatalogItemsInput,
  ): Promise<LogEntry[]> {
    const loggedDate = parseDate(input.date);
    const database = await this.getDatabase();
    const { transaction, done } = startTransaction(
      database,
      [PEOPLE_STORE, LOG_ENTRIES_STORE, CATALOG_ITEMS_STORE],
      'readwrite',
    );
    const personRecord = await requestToPromise<unknown | undefined>(
      transaction.objectStore(PEOPLE_STORE).get(personId),
    );
    if (!personRecord) {
      await done;
      throw new Error('User not found');
    }
    if (storedPersonSchema.parse(personRecord).deletedAt !== null) {
      await done;
      throw new Error('User not found');
    }

    const logStore = transaction.objectStore(LOG_ENTRIES_STORE);
    const catalogStore = transaction.objectStore(CATALOG_ITEMS_STORE);
    const entries: StoredLogEntry[] = [];
    const loggedAt = combineDateAndTime(loggedDate, this.now());

    for (const catalogItemId of input.catalogItemIds) {
      const timestamp = this.nextTimestamp();
      const record = await requestToPromise<unknown | undefined>(
        catalogStore.get(catalogItemId),
      );
      if (!record) {
        await done;
        throw new Error('Catalog item not found');
      }

      const item = storedCatalogItemSchema.parse(record);
      if (item.personId !== personId || item.deletedAt !== null) {
        await done;
        throw new Error('Catalog item not found');
      }

      const entry: StoredLogEntry = {
        id: this.createId(),
        personId,
        loggedDate,
        loggedAt,
        name: item.name,
        calories: item.calories,
        protein: item.protein,
        carbs: item.carbs,
        createdAt: timestamp,
        updatedAt: timestamp,
        deletedAt: null,
      };
      entries.push(entry);
      await requestToPromise(logStore.add(entry));
      await requestToPromise(
        catalogStore.put({
          ...item,
          logCount: item.logCount + 1,
          lastLoggedAt: timestamp,
          updatedAt: timestamp,
        }),
      );
    }

    await done;
    return entries.map(toLogEntry);
  }

  async exportSnapshot(): Promise<StorageSnapshot> {
    const database = await this.getDatabase();
    const { transaction, done } = startTransaction(
      database,
      [PEOPLE_STORE, LOG_ENTRIES_STORE, CATALOG_ITEMS_STORE],
      'readonly',
    );
    const [people, logEntries, catalogItems] = await Promise.all([
      requestToPromise<unknown[]>(
        transaction.objectStore(PEOPLE_STORE).getAll(),
      ),
      requestToPromise<unknown[]>(
        transaction.objectStore(LOG_ENTRIES_STORE).getAll(),
      ),
      requestToPromise<unknown[]>(
        transaction.objectStore(CATALOG_ITEMS_STORE).getAll(),
      ),
    ]);
    await done;

    return {
      version: STORAGE_SNAPSHOT_VERSION,
      exportedAt: this.nextTimestamp(),
      people: people.map((record) => storedPersonSchema.parse(record)),
      logEntries: logEntries.map((record) =>
        storedLogEntrySchema.parse(record),
      ),
      catalogItems: catalogItems.map((record) =>
        storedCatalogItemSchema.parse(record),
      ),
    };
  }

  async importSnapshot(snapshot: StorageSnapshot): Promise<void> {
    const parsed = storageSnapshotSchema.parse(snapshot);
    const database = await this.getDatabase();
    const { transaction, done } = startTransaction(
      database,
      [PEOPLE_STORE, LOG_ENTRIES_STORE, CATALOG_ITEMS_STORE],
      'readwrite',
    );
    const people = transaction.objectStore(PEOPLE_STORE);
    const logEntries = transaction.objectStore(LOG_ENTRIES_STORE);
    const catalogItems = transaction.objectStore(CATALOG_ITEMS_STORE);

    await Promise.all([
      requestToPromise(people.clear()),
      requestToPromise(logEntries.clear()),
      requestToPromise(catalogItems.clear()),
    ]);
    await Promise.all([
      ...parsed.people.map((person) => requestToPromise(people.put(person))),
      ...parsed.logEntries.map((entry) =>
        requestToPromise(logEntries.put(entry)),
      ),
      ...parsed.catalogItems.map((item) =>
        requestToPromise(catalogItems.put(item)),
      ),
    ]);
    await done;
  }

  private nextTimestamp(): string {
    const next = Math.max(this.now().getTime(), this.lastTimestamp + 1);
    this.lastTimestamp = next;
    return new Date(next).toISOString();
  }

  private async getDatabase(): Promise<IDBDatabase> {
    if (!this.databasePromise) {
      this.databasePromise = openDatabase(this.databaseName);
    }
    return this.databasePromise;
  }

  private async readCatalogItems(
    personId: string,
  ): Promise<StoredCatalogItem[]> {
    const database = await this.getDatabase();
    const { transaction, done } = startTransaction(
      database,
      [CATALOG_ITEMS_STORE],
      'readonly',
    );
    const records = await requestToPromise<unknown[]>(
      transaction
        .objectStore(CATALOG_ITEMS_STORE)
        .index(CATALOG_ITEMS_BY_PERSON_INDEX)
        .getAll(personId),
    );
    await done;
    return records
      .map((record) => storedCatalogItemSchema.parse(record))
      .filter((item) => item.deletedAt === null);
  }

  private async recordCatalogItem(
    store: IDBObjectStore,
    personId: string,
    item: MacroEntryInput,
    timestamp: string,
  ): Promise<void> {
    const normalizedName = normalizeName(item.name);
    if (!normalizedName) {
      return;
    }

    const record = await requestToPromise<unknown | undefined>(
      store
        .index(CATALOG_ITEMS_BY_PERSON_NAME_INDEX)
        .get([personId, normalizedName]),
    );

    if (record) {
      const existing = storedCatalogItemSchema.parse(record);
      const next: StoredCatalogItem =
        existing.deletedAt === null
          ? {
              ...existing,
              logCount: existing.logCount + 1,
              lastLoggedAt: timestamp,
              updatedAt: timestamp,
            }
          : {
              ...existing,
              name: item.name.trim(),
              calories: item.calories,
              protein: item.protein,
              carbs: item.carbs,
              isFavorite: false,
              logCount: 1,
              lastLoggedAt: timestamp,
              createdAt: timestamp,
              updatedAt: timestamp,
              deletedAt: null,
            };
      await requestToPromise(store.put(next));
      return;
    }

    const created: StoredCatalogItem = {
      id: this.createId(),
      personId,
      name: item.name.trim(),
      normalizedName,
      calories: item.calories,
      protein: item.protein,
      carbs: item.carbs,
      isFavorite: false,
      logCount: 1,
      lastLoggedAt: timestamp,
      createdAt: timestamp,
      updatedAt: timestamp,
      deletedAt: null,
    };
    await requestToPromise(store.add(created));
  }
}
