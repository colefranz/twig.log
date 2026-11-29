import type {
  CatalogItem,
  CreateCatalogItemInput,
  CreateLogEntryInput,
  CreatePersonInput,
  DailyMealsResponse,
  LogEntry,
  MacroEntryInput,
  PersonSummary,
  QuickLogCatalogItemsInput,
  StorageSnapshot,
  UpdateCatalogItemInput,
  UpdateLogEntryInput,
  UpdateTargetsInput,
} from '@branz/contracts';

export interface StorageAdapter {
  listPeople(): Promise<PersonSummary[]>;
  findPersonByName(name: string): Promise<PersonSummary | null>;
  createPerson(input: CreatePersonInput): Promise<PersonSummary>;
  updateTargets(
    personId: string,
    input: UpdateTargetsInput,
  ): Promise<PersonSummary>;
  updateMacroProfile(
    personId: string,
    profileText: string,
  ): Promise<PersonSummary>;
  deletePerson(personId: string): Promise<void>;

  getDailyMeals(personId: string, date: string): Promise<DailyMealsResponse>;
  createLogEntry(
    personId: string,
    input: CreateLogEntryInput,
  ): Promise<LogEntry>;
  createLogEntries(
    personId: string,
    date: string,
    items: MacroEntryInput[],
  ): Promise<LogEntry[]>;
  updateLogEntry(
    personId: string,
    id: string,
    input: UpdateLogEntryInput,
  ): Promise<LogEntry>;
  deleteLogEntry(personId: string, id: string): Promise<void>;

  listCatalogItems(personId: string): Promise<CatalogItem[]>;
  listQuickAddChips(personId: string, limit?: number): Promise<CatalogItem[]>;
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

  exportSnapshot(): Promise<StorageSnapshot>;
  importSnapshot(snapshot: StorageSnapshot): Promise<void>;
}
