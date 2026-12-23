import type {
  CatalogItem,
  CreateCatalogItemInput,
  CreateLogEntryInput,
  CreatePersonInput,
  DailyMealsResponse,
  LogEntry,
  LogEntryStatus,
  NutrientEntryInput,
  PersonSummary,
  QuickLogCatalogItemsInput,
  StorageSnapshot,
  UpdateCatalogItemInput,
  UpdateLogEntryInput,
  UpdateNutrientSettingsInput,
  UpdatePersonInput,
} from '@branz/contracts';

export interface PeopleStorage {
  listPeople(): Promise<PersonSummary[]>;
  findPersonByName(name: string): Promise<PersonSummary | null>;
  createPerson(input: CreatePersonInput): Promise<PersonSummary>;
  updatePerson(
    personId: string,
    input: UpdatePersonInput,
  ): Promise<PersonSummary>;
  updateNutrientSettings(
    personId: string,
    input: UpdateNutrientSettingsInput,
  ): Promise<PersonSummary>;
  deletePerson(personId: string): Promise<void>;
}

export interface LogEntriesStorage {
  getDailyMeals(personId: string, date: string): Promise<DailyMealsResponse>;
  listLogEntries(
    personId: string,
    from: string,
    to: string,
  ): Promise<LogEntry[]>;
  createLogEntry(
    personId: string,
    input: CreateLogEntryInput,
  ): Promise<LogEntry>;
  createLogEntries(
    personId: string,
    date: string,
    items: NutrientEntryInput[],
    status?: LogEntryStatus,
  ): Promise<LogEntry[]>;
  updateLogEntry(
    personId: string,
    id: string,
    input: UpdateLogEntryInput,
  ): Promise<LogEntry>;
  markLogEntryEaten(personId: string, id: string): Promise<LogEntry>;
  deleteLogEntry(personId: string, id: string): Promise<void>;
}

export interface CatalogStorage {
  listCatalogItems(personId: string): Promise<CatalogItem[]>;
  markCatalogItemRecent(personId: string, id: string): Promise<CatalogItem>;
  createCatalogItem(
    personId: string,
    input: CreateCatalogItemInput,
  ): Promise<CatalogItem>;
  updateCatalogItem(
    personId: string,
    id: string,
    input: UpdateCatalogItemInput,
  ): Promise<CatalogItem>;
  setCatalogFavorite(
    personId: string,
    id: string,
    isFavorite: boolean,
  ): Promise<CatalogItem>;
  deleteCatalogItem(personId: string, id: string): Promise<void>;
  quickLogCatalogItems(
    personId: string,
    input: QuickLogCatalogItemsInput,
  ): Promise<LogEntry[]>;
}

export interface SnapshotStorage {
  exportSnapshot(): Promise<StorageSnapshot>;
  importSnapshot(snapshot: StorageSnapshot): Promise<void>;
}

export interface SettingsStorage {
  readGeminiApiKey(): Promise<string | null>;
  writeGeminiApiKey(apiKey: string | null): Promise<void>;
  readSetting(key: string): Promise<string | null>;
  writeSetting(key: string, value: string | null): Promise<void>;
}

export type StorageAdapter = PeopleStorage &
  LogEntriesStorage &
  CatalogStorage &
  SnapshotStorage &
  SettingsStorage;
