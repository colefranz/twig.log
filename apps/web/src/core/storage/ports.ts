import type {
  StoredCatalogItem,
  StoredLogEntry,
  StoredPerson,
} from '@branz/contracts';
import type { WriteOptions, WriteOrigin } from '@branz/local-first/storage';

export interface StorageClock {
  now(): Date;
  nextTimestamp(): string;
  createId(): string;
}

export interface SnapshotContents {
  readonly people: StoredPerson[];
  readonly logEntries: StoredLogEntry[];
  readonly catalogItems: StoredCatalogItem[];
  readonly geminiApiKey: string | null;
}

export interface PeopleReader {
  get(id: string): Promise<StoredPerson | null>;
  getByNameKey(nameKey: string): Promise<StoredPerson | null>;
  list(): Promise<StoredPerson[]>;
}

export interface PeopleWriter extends PeopleReader {
  put(person: StoredPerson): Promise<void>;
}

export interface LogEntriesReader {
  get(id: string): Promise<StoredLogEntry | null>;
  getByPerson(personId: string): Promise<StoredLogEntry[]>;
  getByPersonDate(personId: string, date: string): Promise<StoredLogEntry[]>;
  getByPersonRange(
    personId: string,
    from: string,
    to: string,
  ): Promise<StoredLogEntry[]>;
}

export interface LogEntriesWriter extends LogEntriesReader {
  add(entry: StoredLogEntry): Promise<void>;
  put(entry: StoredLogEntry): Promise<void>;
}

export interface CatalogReader {
  get(id: string): Promise<StoredCatalogItem | null>;
  getByPerson(personId: string): Promise<StoredCatalogItem[]>;
  getByName(
    personId: string,
    normalizedName: string,
  ): Promise<StoredCatalogItem | null>;
}

export interface CatalogWriter extends CatalogReader {
  add(item: StoredCatalogItem): Promise<void>;
  put(item: StoredCatalogItem): Promise<void>;
}

export interface JournalReader {
  readonly people: PeopleReader;
  readonly logs: LogEntriesReader;
  readonly catalog: CatalogReader;
}

export interface JournalWriter extends JournalReader {
  readonly logs: LogEntriesWriter;
  readonly catalog: CatalogWriter;
}

export interface PeopleStore {
  read<T>(work: (people: PeopleReader) => Promise<T>): Promise<T>;
  write<T>(
    work: (transaction: {
      people: PeopleWriter;
      journal: JournalWriter;
    }) => Promise<T>,
  ): Promise<T>;
}

export interface JournalStore {
  read<T>(work: (transaction: JournalReader) => Promise<T>): Promise<T>;
  write<T>(work: (transaction: JournalWriter) => Promise<T>): Promise<T>;
}

export interface SettingsStore {
  readGeminiApiKey(): Promise<string | null>;
  writeGeminiApiKey(apiKey: string | null): Promise<void>;
  readSetting(key: string): Promise<string | null>;
  writeSetting(key: string, value: string | null): Promise<void>;
}

export interface SnapshotStore {
  readAll(): Promise<SnapshotContents>;
  writeAll(contents: SnapshotContents, options?: WriteOptions): Promise<void>;
}

export interface StorageWriteEvent {
  readonly stores: readonly string[];
  readonly origin: WriteOrigin;
}

export type StorageWriteListener = (event: StorageWriteEvent) => void;

export interface Storage {
  readonly clock: StorageClock;
  readonly people: PeopleStore;
  readonly journal: JournalStore;
  readonly settings: SettingsStore;
  readonly snapshot: SnapshotStore;
  onWrite(listener: StorageWriteListener): () => void;
}
