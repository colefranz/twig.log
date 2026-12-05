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
} from '@branz/contracts';
import type { StorageAdapter } from '../storage/storage-adapter';

export class TrackedStorageAdapter implements StorageAdapter {
  private readonly delegate: StorageAdapter;
  private readonly onWrite: () => void;

  constructor(delegate: StorageAdapter, onWrite: () => void) {
    this.delegate = delegate;
    this.onWrite = onWrite;
  }

  listPeople(): Promise<PersonSummary[]> {
    return this.delegate.listPeople();
  }

  findPersonByName(name: string): Promise<PersonSummary | null> {
    return this.delegate.findPersonByName(name);
  }

  async createPerson(input: CreatePersonInput): Promise<PersonSummary> {
    const person = await this.delegate.createPerson(input);
    this.onWrite();
    return person;
  }

  async updateNutrientSettings(
    personId: string,
    input: UpdateNutrientSettingsInput,
  ): Promise<PersonSummary> {
    const person = await this.delegate.updateNutrientSettings(personId, input);
    this.onWrite();
    return person;
  }

  async updateNutritionProfile(
    personId: string,
    profileText: string,
  ): Promise<PersonSummary> {
    const person = await this.delegate.updateNutritionProfile(
      personId,
      profileText,
    );
    this.onWrite();
    return person;
  }

  async deletePerson(personId: string): Promise<void> {
    await this.delegate.deletePerson(personId);
    this.onWrite();
  }

  getDailyMeals(personId: string, date: string): Promise<DailyMealsResponse> {
    return this.delegate.getDailyMeals(personId, date);
  }

  async createLogEntry(
    personId: string,
    input: CreateLogEntryInput,
  ): Promise<LogEntry> {
    const entry = await this.delegate.createLogEntry(personId, input);
    this.onWrite();
    return entry;
  }

  async createLogEntries(
    personId: string,
    date: string,
    items: NutrientEntryInput[],
    status?: LogEntryStatus,
  ): Promise<LogEntry[]> {
    const entries = await this.delegate.createLogEntries(
      personId,
      date,
      items,
      status,
    );
    this.onWrite();
    return entries;
  }

  async updateLogEntry(
    personId: string,
    id: string,
    input: UpdateLogEntryInput,
  ): Promise<LogEntry> {
    const entry = await this.delegate.updateLogEntry(personId, id, input);
    this.onWrite();
    return entry;
  }

  async markLogEntryEaten(personId: string, id: string): Promise<LogEntry> {
    const entry = await this.delegate.markLogEntryEaten(personId, id);
    this.onWrite();
    return entry;
  }

  async deleteLogEntry(personId: string, id: string): Promise<void> {
    await this.delegate.deleteLogEntry(personId, id);
    this.onWrite();
  }

  listCatalogItems(personId: string): Promise<CatalogItem[]> {
    return this.delegate.listCatalogItems(personId);
  }

  listQuickAddChips(personId: string): Promise<CatalogItem[]> {
    return this.delegate.listQuickAddChips(personId);
  }

  async createCatalogItem(
    personId: string,
    input: CreateCatalogItemInput,
  ): Promise<CatalogItem> {
    const item = await this.delegate.createCatalogItem(personId, input);
    this.onWrite();
    return item;
  }

  async updateCatalogItem(
    personId: string,
    id: string,
    input: UpdateCatalogItemInput,
  ): Promise<CatalogItem> {
    const item = await this.delegate.updateCatalogItem(personId, id, input);
    this.onWrite();
    return item;
  }

  async setCatalogFavorite(
    personId: string,
    id: string,
    isFavorite: boolean,
  ): Promise<CatalogItem> {
    const item = await this.delegate.setCatalogFavorite(
      personId,
      id,
      isFavorite,
    );
    this.onWrite();
    return item;
  }

  async deleteCatalogItem(personId: string, id: string): Promise<void> {
    await this.delegate.deleteCatalogItem(personId, id);
    this.onWrite();
  }

  async quickLogCatalogItems(
    personId: string,
    input: QuickLogCatalogItemsInput,
  ): Promise<LogEntry[]> {
    const entries = await this.delegate.quickLogCatalogItems(personId, input);
    this.onWrite();
    return entries;
  }

  exportSnapshot(): Promise<StorageSnapshot> {
    return this.delegate.exportSnapshot();
  }

  async importSnapshot(snapshot: StorageSnapshot): Promise<void> {
    await this.delegate.importSnapshot(snapshot);
    this.onWrite();
  }
}
