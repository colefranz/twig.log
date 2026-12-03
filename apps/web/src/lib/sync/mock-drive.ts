import { storageSnapshotSchema, type StorageSnapshot } from '@branz/contracts';
import { createUuid } from '../uuid';
import type { DriveTokenSource } from './drive-auth';
import type {
  RemoteSnapshotFile,
  RemoteSnapshotStore,
} from './google-drive-sync-provider';

export const MOCK_DRIVE_STORAGE_KEY = 'branz_mock_drive_snapshot';

const MOCK_ACCESS_TOKEN = 'mock-drive-access-token';

export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

interface MockDriveFile extends RemoteSnapshotFile {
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

export class MockDriveTokenSource implements DriveTokenSource {
  ensureToken(): Promise<string> {
    return Promise.resolve(MOCK_ACCESS_TOKEN);
  }

  invalidateToken(): void {}

  signOut(): Promise<void> {
    return Promise.resolve();
  }
}

export class MockDriveSnapshotStore implements RemoteSnapshotStore {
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
      throw new Error('Mock Drive snapshot not found.');
    }
    return file.snapshot;
  }

  async upload(
    snapshot: StorageSnapshot,
    fileId: string | null,
  ): Promise<RemoteSnapshotFile> {
    const file: MockDriveFile = {
      id: fileId ?? createUuid(),
      modifiedTime: new Date().toISOString(),
      snapshot,
    };
    this.storage.setItem(MOCK_DRIVE_STORAGE_KEY, JSON.stringify(file));
    return { id: file.id, modifiedTime: file.modifiedTime };
  }

  private read(): MockDriveFile | null {
    const raw = this.storage.getItem(MOCK_DRIVE_STORAGE_KEY);
    if (!raw) {
      return null;
    }

    try {
      const parsed = JSON.parse(raw) as Partial<MockDriveFile>;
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
