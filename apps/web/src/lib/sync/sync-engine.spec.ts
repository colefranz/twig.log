import 'fake-indexeddb/auto';
import { describe, expect, it, vi } from 'vitest';
import type { StorageSnapshot } from '@branz/contracts';
import { IndexedDbStorageAdapter } from '../storage/indexed-db-storage-adapter';
import type { DriveTokenSource } from './drive-auth';
import type {
  DriveSyncSettings,
  DriveSyncSettingsStore,
} from './drive-settings';
import type {
  RemoteSnapshotFile,
  RemoteSnapshotStore,
} from './google-drive-sync-provider';
import { SyncEngine } from './sync-engine';

class MemorySettings implements DriveSyncSettingsStore {
  settings: DriveSyncSettings;

  constructor(settings: DriveSyncSettings) {
    this.settings = settings;
  }

  read(): DriveSyncSettings {
    return this.settings;
  }

  write(settings: DriveSyncSettings): void {
    this.settings = settings;
  }

  clear(): void {
    this.settings = {
      enabled: false,
      fileId: null,
      lastSyncedAt: null,
      pendingChanges: false,
    };
  }
}

class MemoryDrive implements RemoteSnapshotStore {
  file: (RemoteSnapshotFile & { snapshot: StorageSnapshot }) | null = null;
  uploads = 0;
  private clock = 0;

  findFile(): Promise<RemoteSnapshotFile | null> {
    return Promise.resolve(
      this.file
        ? { id: this.file.id, modifiedTime: this.file.modifiedTime }
        : null,
    );
  }

  download(): Promise<StorageSnapshot> {
    if (!this.file) {
      throw new Error('No remote file');
    }
    return Promise.resolve(this.file.snapshot);
  }

  upload(
    snapshot: StorageSnapshot,
    fileId: string | null,
  ): Promise<RemoteSnapshotFile> {
    this.uploads += 1;
    this.clock += 1000;
    const modifiedTime = new Date(
      Date.parse('2026-11-29T12:00:00.000Z') + this.clock,
    ).toISOString();
    this.file = { id: fileId ?? 'drive-file', modifiedTime, snapshot };
    return Promise.resolve({ id: this.file.id, modifiedTime });
  }
}

function tokenSource(): DriveTokenSource {
  return {
    ensureToken: () => Promise.resolve('access-token'),
    signOut: () => Promise.resolve(),
  };
}

function createStorage(): IndexedDbStorageAdapter {
  return new IndexedDbStorageAdapter({
    databaseName: `branz-sync-test-${crypto.randomUUID()}`,
  });
}

function remoteSnapshot(name: string): StorageSnapshot {
  return {
    version: 1,
    exportedAt: '2026-11-29T11:00:00.000Z',
    people: [
      {
        id: crypto.randomUUID(),
        name,
        nameKey: name.toLowerCase(),
        targetCalories: 2200,
        targetProtein: 160,
        targetCarbs: 220,
        macroProfile: null,
        createdAt: '2026-11-29T11:00:00.000Z',
        updatedAt: '2026-11-29T11:00:00.000Z',
      },
    ],
    logEntries: [],
    catalogItems: [],
  };
}

describe('SyncEngine', () => {
  it('creates the Drive snapshot when connecting', async () => {
    const storage = createStorage();
    await storage.createPerson({ name: 'Cole' });
    const remote = new MemoryDrive();
    const settings = new MemorySettings({
      enabled: false,
      fileId: null,
      lastSyncedAt: null,
      pendingChanges: false,
    });
    const engine = new SyncEngine({
      storage,
      remote,
      auth: tokenSource(),
      settings,
      isOnline: () => true,
    });

    await engine.connect();

    expect(remote.file?.snapshot.people).toHaveLength(1);
    expect(settings.settings).toMatchObject({
      enabled: true,
      fileId: 'drive-file',
    });
    expect(engine.getState()).toMatchObject({
      status: 'idle',
      hasLocalChanges: false,
    });
  });

  it('restores a newer remote snapshot when there are no local changes', async () => {
    const storage = createStorage();
    const remote = new MemoryDrive();
    remote.file = {
      id: 'drive-file',
      modifiedTime: '2026-11-29T12:00:00.000Z',
      snapshot: remoteSnapshot('Remote'),
    };
    const settings = new MemorySettings({
      enabled: true,
      fileId: 'drive-file',
      lastSyncedAt: '2026-11-29T10:00:00.000Z',
      pendingChanges: false,
    });
    const onRemoteApplied = vi.fn();
    const engine = new SyncEngine({
      storage,
      remote,
      auth: tokenSource(),
      settings,
      onRemoteApplied,
      isOnline: () => true,
    });

    await engine.syncNow();

    const people = await storage.listPeople();
    expect(people.map((person) => person.name)).toEqual(['Remote']);
    expect(settings.settings.lastSyncedAt).toBe('2026-11-29T12:00:00.000Z');
    expect(onRemoteApplied).toHaveBeenCalledOnce();
    expect(engine.getState().status).toBe('idle');
  });

  it('flags a conflict without overwriting either copy', async () => {
    const storage = createStorage();
    await storage.createPerson({ name: 'Local' });
    const remote = new MemoryDrive();
    remote.file = {
      id: 'drive-file',
      modifiedTime: '2026-11-29T12:00:00.000Z',
      snapshot: remoteSnapshot('Remote'),
    };
    const settings = new MemorySettings({
      enabled: true,
      fileId: 'drive-file',
      lastSyncedAt: '2026-11-29T10:00:00.000Z',
      pendingChanges: false,
    });
    const engine = new SyncEngine({
      storage,
      remote,
      auth: tokenSource(),
      settings,
      isOnline: () => true,
    });

    engine.markDirty();
    await engine.syncNow();

    expect(engine.getState()).toMatchObject({
      status: 'conflict',
      hasLocalChanges: true,
    });
    expect(settings.settings.pendingChanges).toBe(true);
    expect(remote.uploads).toBe(0);
    expect((await storage.listPeople()).map((person) => person.name)).toEqual([
      'Local',
    ]);
  });

  it('resumes queued local changes after a reload', async () => {
    const storage = createStorage();
    await storage.createPerson({ name: 'Local' });
    const remote = new MemoryDrive();
    const settings = new MemorySettings({
      enabled: true,
      fileId: 'drive-file',
      lastSyncedAt: null,
      pendingChanges: true,
    });
    const engine = new SyncEngine({
      storage,
      remote,
      auth: tokenSource(),
      settings,
      isOnline: () => true,
    });

    expect(engine.getState().hasLocalChanges).toBe(true);
    await engine.syncNow();

    expect(remote.uploads).toBe(1);
    expect(settings.settings.pendingChanges).toBe(false);
  });

  it('overwrites the cloud copy with local data after a conflict', async () => {
    const storage = createStorage();
    await storage.createPerson({ name: 'Local' });
    const remote = new MemoryDrive();
    remote.file = {
      id: 'drive-file',
      modifiedTime: '2026-11-29T12:00:00.000Z',
      snapshot: remoteSnapshot('Remote'),
    };
    const settings = new MemorySettings({
      enabled: true,
      fileId: 'drive-file',
      lastSyncedAt: '2026-11-29T10:00:00.000Z',
      pendingChanges: false,
    });
    const engine = new SyncEngine({
      storage,
      remote,
      auth: tokenSource(),
      settings,
      isOnline: () => true,
    });

    engine.markDirty();
    await engine.syncNow();
    await engine.resolveConflict('local');

    expect(remote.uploads).toBe(1);
    expect(settings.settings.pendingChanges).toBe(false);
    expect(remote.file?.snapshot.people.map((person) => person.name)).toEqual([
      'Local',
    ]);
    expect(engine.getState()).toMatchObject({
      status: 'idle',
      hasLocalChanges: false,
    });
  });
});
