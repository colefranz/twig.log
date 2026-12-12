import { storageSnapshotSchema, type StorageSnapshot } from '@branz/contracts';
import { createUuid } from '../uuid';
import type {
  CloudTokenSource,
  RemoteSnapshotFile,
  RemoteSnapshotStore,
} from './remote-snapshot-store';

export const LOCAL_SNAPSHOT_STORAGE_KEY = 'branz_mock_drive_snapshot';

const LOCAL_ACCESS_TOKEN = 'local-backup-access-token';

export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

interface LocalSnapshotFile extends RemoteSnapshotFile {
  snapshot: StorageSnapshot;
}

const memoryStorage = new Map<string, string>();

function defaultStorage(): KeyValueStorage {
  if (typeof window !== 'undefined') {
    return window.localStorage;
  }

  return {
    getItem: (key) => memoryStorage.get(key) ?? null,
    setItem: (key, value) => {
      memoryStorage.set(key, value);
    },
    removeItem: (key) => {
      memoryStorage.delete(key);
    },
  };
}

export class LocalTokenSource implements CloudTokenSource {
  ensureToken(): Promise<string> {
    return Promise.resolve(LOCAL_ACCESS_TOKEN);
  }

  hasToken(): boolean {
    return true;
  }

  invalidateToken(): void {}

  signOut(): Promise<void> {
    return Promise.resolve();
  }
}

export class LocalSnapshotStore implements RemoteSnapshotStore {
  private readonly storage: KeyValueStorage;

  constructor(storage: KeyValueStorage = defaultStorage()) {
    this.storage = storage;
  }

  async findFile(): Promise<RemoteSnapshotFile | null> {
    const file = this.read();
    return file ? { id: file.id, modifiedTime: file.modifiedTime } : null;
  }

  async download(fileId: string): Promise<StorageSnapshot> {
    const file = this.read();
    if (!file || file.id !== fileId) {
      throw new Error('Local backup snapshot not found.');
    }
    return file.snapshot;
  }

  async upload(
    snapshot: StorageSnapshot,
    fileId: string | null,
  ): Promise<RemoteSnapshotFile> {
    const file: LocalSnapshotFile = {
      id: fileId ?? createUuid(),
      modifiedTime: new Date().toISOString(),
      snapshot,
    };
    this.storage.setItem(LOCAL_SNAPSHOT_STORAGE_KEY, JSON.stringify(file));
    return { id: file.id, modifiedTime: file.modifiedTime };
  }

  private read(): LocalSnapshotFile | null {
    const raw = this.storage.getItem(LOCAL_SNAPSHOT_STORAGE_KEY);
    if (!raw) {
      return null;
    }

    try {
      const parsed = JSON.parse(raw) as Partial<LocalSnapshotFile>;
      if (
        typeof parsed.id !== 'string' ||
        typeof parsed.modifiedTime !== 'string'
      ) {
        return null;
      }
      const snapshot = storageSnapshotSchema.safeParse(parsed.snapshot);
      return snapshot.success
        ? {
            id: parsed.id,
            modifiedTime: parsed.modifiedTime,
            snapshot: snapshot.data,
          }
        : null;
    } catch {
      return null;
    }
  }
}
