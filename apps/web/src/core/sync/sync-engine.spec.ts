import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  defaultNutrientOrder,
  defaultNutrientStates,
  emptyNutrientValues,
  toTargetFields,
  type NutrientValues,
  type StorageSnapshot,
} from '@branz/contracts';
import {
  createIndexedDbRuntime,
  type IndexedDbRuntime,
} from '../../lib/storage/indexed-db/indexed-db-storage-adapter';
import type {
  CloudBackupSettings,
  CloudBackupSettingsStore,
} from '../../lib/sync/cloud-backup-settings';
import type {
  CloudTokenSource,
  GistRawTransport,
  RemoteSnapshotFile,
} from '../transports/gist';
import { SyncEngine } from './sync-engine';

afterEach(() => {
  vi.unstubAllGlobals();
});

class MemorySettings implements CloudBackupSettingsStore {
  settings: CloudBackupSettings;

  constructor(settings: CloudBackupSettings) {
    this.settings = settings;
  }

  read(): CloudBackupSettings {
    return this.settings;
  }

  write(settings: CloudBackupSettings): void {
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

class MemoryRemote implements GistRawTransport {
  readonly carriesSecrets = false;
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

  readRaw(): Promise<StorageSnapshot> {
    if (!this.file) {
      throw new Error('No remote file');
    }
    return Promise.resolve(this.file.snapshot);
  }

  writeRaw(
    snapshot: StorageSnapshot,
    fileId: string | null,
  ): Promise<RemoteSnapshotFile> {
    this.uploads += 1;
    this.clock += 1000;
    const modifiedTime = new Date(
      Date.parse('2026-11-29T12:00:00.000Z') + this.clock,
    ).toISOString();
    this.file = { id: fileId ?? 'remote-file', modifiedTime, snapshot };
    return Promise.resolve({ id: this.file.id, modifiedTime });
  }
}

function tokenSource(): CloudTokenSource {
  return {
    ensureToken: () => Promise.resolve('access-token'),
    hasToken: () => true,
    invalidateToken: () => undefined,
    signOut: () => Promise.resolve(),
  };
}

function createStorage(): IndexedDbRuntime {
  return createIndexedDbRuntime({
    databaseName: `branz-sync-test-${crypto.randomUUID()}`,
  });
}

function nutrientSettings(overrides: Partial<NutrientValues> = {}) {
  return {
    ...toTargetFields({ ...emptyNutrientValues(), ...overrides }),
    nutrientStates: defaultNutrientStates(),
    nutrientOrder: defaultNutrientOrder(),
    tdeeProfile: null,
    targetMeta: {
      source: 'manual' as const,
      planAppliedAt: null,
      calorieDelta: 0,
    },
  };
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
        ...nutrientSettings({ calories: 2200, protein: 160, carbs: 220 }),
        createdAt: '2026-11-29T11:00:00.000Z',
        updatedAt: '2026-11-29T11:00:00.000Z',
        deletedAt: null,
      },
    ],
    logEntries: [],
    catalogItems: [],
  };
}

describe('SyncEngine', () => {
  it('creates the cloud snapshot when connecting', async () => {
    const storage = createStorage();
    await storage.adapter.createPerson({ name: 'Cole' });
    const remote = new MemoryRemote();
    const settings = new MemorySettings({
      enabled: false,
      fileId: null,
      lastSyncedAt: null,
      pendingChanges: false,
    });
    const engine = new SyncEngine({
      snapshot: storage.snapshot,
      transport: remote,
      auth: tokenSource(),
      settings,
      isOnline: () => true,
    });

    await engine.connect();

    expect(remote.file?.snapshot.people).toHaveLength(1);
    expect(settings.settings).toMatchObject({
      enabled: true,
      fileId: 'remote-file',
      pendingChanges: false,
    });
    expect(engine.getState()).toMatchObject({
      status: 'idle',
      hasLocalChanges: false,
    });
  });

  it('never uploads the local Gemini key to the gist transport', async () => {
    const storage = createStorage();
    await storage.adapter.createPerson({ name: 'Cole' });
    await storage.adapter.writeGeminiApiKey('local-gemini-key');
    const remote = new MemoryRemote();
    const settings = new MemorySettings({
      enabled: false,
      fileId: null,
      lastSyncedAt: null,
      pendingChanges: false,
    });
    const engine = new SyncEngine({
      snapshot: storage.snapshot,
      transport: remote,
      auth: tokenSource(),
      settings,
      isOnline: () => true,
    });

    await engine.connect();

    expect(remote.file?.snapshot).not.toHaveProperty('geminiApiKey');
    expect(await storage.adapter.readGeminiApiKey()).toBe('local-gemini-key');
  });

  it('pulls the cloud snapshot into an empty store when connecting', async () => {
    const storage = createStorage();
    const remote = new MemoryRemote();
    remote.file = {
      id: 'remote-file',
      modifiedTime: '2026-11-29T12:00:00.000Z',
      snapshot: remoteSnapshot('Remote'),
    };
    const settings = new MemorySettings({
      enabled: false,
      fileId: null,
      lastSyncedAt: null,
      pendingChanges: false,
    });
    const engine = new SyncEngine({
      snapshot: storage.snapshot,
      transport: remote,
      auth: tokenSource(),
      settings,
      isOnline: () => true,
    });

    await engine.connect();

    expect(
      (await storage.adapter.listPeople()).map((person) => person.name),
    ).toEqual(['Remote']);
    expect(remote.uploads).toBe(0);
    expect(remote.file?.snapshot.people.map((person) => person.name)).toEqual([
      'Remote',
    ]);
    expect(settings.settings).toMatchObject({
      enabled: true,
      fileId: 'remote-file',
      lastSyncedAt: '2026-11-29T12:00:00.000Z',
      pendingChanges: false,
    });
    expect(engine.getState()).toMatchObject({
      status: 'idle',
      hasLocalChanges: false,
    });
  });

  it('restores a newer remote snapshot when there are no local changes', async () => {
    const storage = createStorage();
    const remote = new MemoryRemote();
    remote.file = {
      id: 'remote-file',
      modifiedTime: '2026-11-29T12:00:00.000Z',
      snapshot: remoteSnapshot('Remote'),
    };
    const settings = new MemorySettings({
      enabled: true,
      fileId: 'remote-file',
      lastSyncedAt: '2026-11-29T10:00:00.000Z',
      pendingChanges: false,
    });
    const onRemoteApplied = vi.fn();
    const engine = new SyncEngine({
      snapshot: storage.snapshot,
      transport: remote,
      auth: tokenSource(),
      settings,
      onRemoteApplied,
      isOnline: () => true,
    });

    await engine.syncNow();

    const people = await storage.adapter.listPeople();
    expect(people.map((person) => person.name)).toEqual(['Remote']);
    expect(settings.settings.lastSyncedAt).toBe('2026-11-29T12:00:00.000Z');
    expect(onRemoteApplied).toHaveBeenCalledOnce();
    expect(engine.getState().status).toBe('idle');
  });

  it('merges local and remote changes instead of overwriting either copy', async () => {
    const storage = createStorage();
    await storage.adapter.createPerson({ name: 'Local' });
    const remote = new MemoryRemote();
    remote.file = {
      id: 'remote-file',
      modifiedTime: '2026-11-29T12:00:00.000Z',
      snapshot: remoteSnapshot('Remote'),
    };
    const settings = new MemorySettings({
      enabled: true,
      fileId: 'remote-file',
      lastSyncedAt: '2026-11-29T10:00:00.000Z',
      pendingChanges: false,
    });
    const engine = new SyncEngine({
      snapshot: storage.snapshot,
      transport: remote,
      auth: tokenSource(),
      settings,
      isOnline: () => true,
    });

    engine.markDirty();
    await engine.syncNow();

    expect(
      (await storage.adapter.listPeople()).map((person) => person.name).sort(),
    ).toEqual(['Local', 'Remote']);
    expect(
      remote.file?.snapshot.people.map((person) => person.name).sort(),
    ).toEqual(['Local', 'Remote']);
    expect(engine.getState()).toMatchObject({
      status: 'idle',
      hasLocalChanges: false,
    });
  });

  it('marks local writes dirty but not applied remote snapshots', async () => {
    const remote = new MemoryRemote();
    remote.file = {
      id: 'remote-file',
      modifiedTime: '2026-11-29T12:00:00.000Z',
      snapshot: remoteSnapshot('Remote'),
    };
    const settings = new MemorySettings({
      enabled: true,
      fileId: 'remote-file',
      lastSyncedAt: '2026-11-29T10:00:00.000Z',
      pendingChanges: false,
    });
    let notifyWrite: () => void = () => undefined;
    const storage = createIndexedDbRuntime({
      databaseName: `branz-sync-test-${crypto.randomUUID()}`,
      onWrite: (event) => {
        if (event.origin === 'local') {
          notifyWrite();
        }
      },
    });
    const engine = new SyncEngine({
      snapshot: storage.snapshot,
      transport: remote,
      auth: tokenSource(),
      settings,
      isOnline: () => true,
    });
    notifyWrite = () => engine.markDirty();

    await engine.syncNow();
    expect(engine.getState().hasLocalChanges).toBe(false);

    await storage.adapter.createPerson({ name: 'Local' });
    expect(engine.getState().hasLocalChanges).toBe(true);
  });

  it('repairs a cloud copy that lists the same person twice', async () => {
    const storage = createStorage();
    const keptId = '0e81c634-1876-4d19-8c3f-ff8bf68b7af2';
    const droppedId = '9525bd96-67d7-4b9d-b33d-56c188d3ffd3';
    const entryId = crypto.randomUUID();
    const remote = new MemoryRemote();
    remote.file = {
      id: 'remote-file',
      modifiedTime: '2026-11-30T23:17:35.986Z',
      snapshot: {
        version: 1,
        exportedAt: '2026-11-30T23:17:35.986Z',
        people: [
          {
            id: keptId,
            name: 'Cole',
            nameKey: 'cole',
            ...nutrientSettings({ calories: 2800, protein: 170, carbs: 315 }),
            createdAt: '2026-11-30T01:40:52.882Z',
            updatedAt: '2026-11-30T02:04:56.571Z',
            deletedAt: null,
          },
          {
            id: droppedId,
            name: 'Cole',
            nameKey: 'cole',
            ...nutrientSettings({ calories: 2200, protein: 160, carbs: 220 }),
            createdAt: '2026-11-30T00:23:47.207Z',
            updatedAt: '2026-11-30T00:23:47.207Z',
            deletedAt: null,
          },
        ],
        logEntries: [
          {
            id: entryId,
            personId: droppedId,
            loggedDate: '2026-11-24',
            name: 'Banana',
            ...emptyNutrientValues(),
            calories: 105,
            protein: 1,
            carbs: 27,
            status: 'eaten',
            createdAt: '2026-11-30T02:04:33.923Z',
            updatedAt: '2026-11-30T02:04:33.923Z',
            deletedAt: null,
          },
        ],
        catalogItems: [],
      },
    };
    const settings = new MemorySettings({
      enabled: true,
      fileId: 'remote-file',
      lastSyncedAt: '2026-11-30T00:00:00.000Z',
      pendingChanges: false,
    });
    const engine = new SyncEngine({
      snapshot: storage.snapshot,
      transport: remote,
      auth: tokenSource(),
      settings,
      isOnline: () => true,
    });

    await engine.syncNow();

    const people = await storage.adapter.listPeople();
    expect(people).toHaveLength(1);
    expect(remote.file?.snapshot.people).toHaveLength(1);
    const meals = await storage.adapter.getDailyMeals(
      people[0]!.id,
      '2026-11-24',
    );
    expect(meals.entries.map((entry) => entry.name)).toEqual(['Banana']);
  });

  it('leaves the cloud copy untouched when both copies already match', async () => {
    const storage = createStorage();
    await storage.adapter.createPerson({ name: 'Cole' });
    const snapshot = await storage.adapter.exportSnapshot();
    const remote = new MemoryRemote();
    remote.file = {
      id: 'remote-file',
      modifiedTime: '2026-11-30T12:00:00.000Z',
      snapshot,
    };
    const settings = new MemorySettings({
      enabled: true,
      fileId: 'remote-file',
      lastSyncedAt: '2026-11-30T10:00:00.000Z',
      pendingChanges: false,
    });
    const engine = new SyncEngine({
      snapshot: storage.snapshot,
      transport: remote,
      auth: tokenSource(),
      settings,
      isOnline: () => true,
    });

    await engine.syncNow();

    expect(remote.uploads).toBe(0);
    expect(engine.getState()).toMatchObject({
      status: 'idle',
      hasLocalChanges: false,
    });
  });

  it('resumes queued local changes after a reload', async () => {
    const storage = createStorage();
    await storage.adapter.createPerson({ name: 'Local' });
    const remote = new MemoryRemote();
    const settings = new MemorySettings({
      enabled: true,
      fileId: 'remote-file',
      lastSyncedAt: null,
      pendingChanges: true,
    });
    const engine = new SyncEngine({
      snapshot: storage.snapshot,
      transport: remote,
      auth: tokenSource(),
      settings,
      isOnline: () => true,
    });

    expect(engine.getState().hasLocalChanges).toBe(true);
    await engine.syncNow();

    expect(remote.uploads).toBe(1);
    expect(settings.settings.pendingChanges).toBe(false);
  });

  it('syncs automatically when the app opens', async () => {
    const storage = createStorage();
    const remote = new MemoryRemote();
    remote.file = {
      id: 'remote-file',
      modifiedTime: '2026-11-29T12:00:00.000Z',
      snapshot: remoteSnapshot('Remote'),
    };
    const settings = new MemorySettings({
      enabled: true,
      fileId: 'remote-file',
      lastSyncedAt: '2026-11-29T10:00:00.000Z',
      pendingChanges: false,
    });
    const engine = new SyncEngine({
      snapshot: storage.snapshot,
      transport: remote,
      auth: tokenSource(),
      settings,
      isOnline: () => true,
      autoSyncDelayMs: 0,
    });

    engine.startAutoSync();
    try {
      await vi.waitFor(async () => {
        const people = await storage.adapter.listPeople();
        expect(people.map((person) => person.name)).toEqual(['Remote']);
      });
      expect(engine.getState().status).toBe('idle');
    } finally {
      engine.stopAutoSync();
    }
  });

  it('pushes a change after the debounce without pressing Sync now', async () => {
    const storage = createStorage();
    const snapshot = await storage.adapter.exportSnapshot();
    const remote = new MemoryRemote();
    remote.file = {
      id: 'remote-file',
      modifiedTime: '2026-11-29T12:00:00.000Z',
      snapshot,
    };
    const settings = new MemorySettings({
      enabled: true,
      fileId: 'remote-file',
      lastSyncedAt: '2026-11-29T12:00:00.000Z',
      pendingChanges: false,
    });
    let notifyWrite: () => void = () => undefined;
    const writable = createIndexedDbRuntime({
      databaseName: `branz-sync-test-${crypto.randomUUID()}`,
      onWrite: (event) => {
        if (event.origin === 'local') {
          notifyWrite();
        }
      },
    });
    const engine = new SyncEngine({
      snapshot: writable.snapshot,
      transport: remote,
      auth: tokenSource(),
      settings,
      isOnline: () => true,
      autoSyncDelayMs: 0,
    });
    notifyWrite = () => engine.markDirty();

    engine.startAutoSync();
    try {
      await vi.waitFor(() => expect(engine.getState().status).toBe('idle'));
      expect(remote.uploads).toBe(0);

      await writable.adapter.createPerson({ name: 'Local' });

      await vi.waitFor(() => expect(remote.uploads).toBe(1));
      expect(remote.file?.snapshot.people.map((person) => person.name)).toEqual(
        ['Local'],
      );
      expect(engine.getState()).toMatchObject({
        status: 'idle',
        hasLocalChanges: false,
      });
    } finally {
      engine.stopAutoSync();
    }
  });

  it('syncs queued changes when the network returns', async () => {
    const listeners = new Map<string, () => void>();
    vi.stubGlobal('window', {
      addEventListener: (type: string, listener: () => void) =>
        listeners.set(type, listener),
      removeEventListener: (type: string) => listeners.delete(type),
    });
    const storage = createStorage();
    await storage.adapter.createPerson({ name: 'Local' });
    const remote = new MemoryRemote();
    const settings = new MemorySettings({
      enabled: true,
      fileId: null,
      lastSyncedAt: null,
      pendingChanges: true,
    });
    let online = false;
    const engine = new SyncEngine({
      snapshot: storage.snapshot,
      transport: remote,
      auth: tokenSource(),
      settings,
      isOnline: () => online,
      autoSyncDelayMs: 0,
    });

    engine.startAutoSync();
    try {
      expect(engine.getState().status).toBe('offline');
      expect(remote.uploads).toBe(0);

      online = true;
      listeners.get('online')?.();

      await vi.waitFor(() => expect(remote.uploads).toBe(1));
      expect(engine.getState()).toMatchObject({
        status: 'idle',
        hasLocalChanges: false,
      });
    } finally {
      engine.stopAutoSync();
    }
  });
});
