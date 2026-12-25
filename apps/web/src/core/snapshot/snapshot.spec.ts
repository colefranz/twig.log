import {
  defaultNutrientOrder,
  defaultNutrientStates,
  emptyNutrientValues,
  toTargetFields,
  type StorageSnapshot,
  type StoredCatalogItem,
  type StoredLogEntry,
  type StoredPerson,
} from '@branz/contracts';
import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { createIndexedDbStorage, type Storage } from '../storage';
import {
  createSnapshot,
  InvalidSnapshotError,
  normalizeSnapshot,
  snapshotsEqual,
  type SnapshotAppliedEvent,
} from './snapshot';

function person(
  id: string,
  name: string,
  updatedAt: string,
  deletedAt: string | null = null,
): StoredPerson {
  return {
    id,
    name,
    nameKey: name.toLowerCase(),
    ...toTargetFields({
      ...emptyNutrientValues(),
      calories: 2200,
      protein: 160,
      carbs: 220,
    }),
    nutrientStates: defaultNutrientStates(),
    nutrientOrder: defaultNutrientOrder(),
    tdeeProfile: null,
    targetMeta: { source: 'manual', planAppliedAt: null, calorieDelta: 0 },
    createdAt: '2026-11-01T08:00:00.000Z',
    updatedAt,
    deletedAt,
  };
}

function entry(
  id: string,
  personId: string,
  name: string,
  updatedAt: string,
  deletedAt: string | null = null,
): StoredLogEntry {
  return {
    id,
    personId,
    loggedDate: '2026-11-29',
    name,
    ...emptyNutrientValues(),
    calories: 400,
    protein: 30,
    carbs: 40,
    status: 'eaten',
    createdAt: '2026-11-29T08:00:00.000Z',
    updatedAt,
    deletedAt,
  };
}

function catalogItem(
  id: string,
  personId: string,
  name: string,
  updatedAt: string,
): StoredCatalogItem {
  return {
    id,
    personId,
    name,
    normalizedName: name.toLowerCase(),
    ...emptyNutrientValues(),
    calories: 400,
    protein: 30,
    carbs: 40,
    isFavorite: false,
    logCount: 1,
    lastLoggedAt: '2026-11-29T08:00:00.000Z',
    createdAt: '2026-11-01T08:00:00.000Z',
    updatedAt,
    deletedAt: null,
  };
}

function snapshot(parts: {
  people: StoredPerson[];
  logEntries?: StoredLogEntry[];
  catalogItems?: StoredCatalogItem[];
  geminiApiKey?: string;
}): StorageSnapshot {
  return {
    version: 1,
    exportedAt: '2026-11-29T08:00:00.000Z',
    people: parts.people,
    logEntries: parts.logEntries ?? [],
    catalogItems: parts.catalogItems ?? [],
    ...(parts.geminiApiKey ? { geminiApiKey: parts.geminiApiKey } : {}),
  };
}

function createTestStorage(now = new Date('2026-11-29T12:00:00.000Z')) {
  const storage = createIndexedDbStorage({
    databaseName: `branz-snapshot-test-${crypto.randomUUID()}`,
    now: () => now,
  });
  return {
    storage,
    snapshot: createSnapshot({ storage }),
  };
}

async function seedKey(storage: Storage, geminiApiKey: string): Promise<void> {
  await storage.settings.writeGeminiApiKey(geminiApiKey);
}

describe('snapshot module', () => {
  it('exports the full local snapshot including tombstones and the Gemini key', async () => {
    const { storage, snapshot: snapshots } = createTestStorage();
    const id = crypto.randomUUID();
    const live = entry(
      crypto.randomUUID(),
      id,
      'Oats',
      '2026-11-29T08:00:00.000Z',
    );
    const deleted = entry(
      crypto.randomUUID(),
      id,
      'Deleted',
      '2026-11-29T09:00:00.000Z',
      '2026-11-29T09:00:00.000Z',
    );
    const item = catalogItem(
      crypto.randomUUID(),
      id,
      'Oats',
      '2026-11-29T08:00:00.000Z',
    );
    await storage.snapshot.writeAll({
      people: [person(id, 'Cole', '2026-11-29T08:00:00.000Z')],
      logEntries: [live, deleted],
      catalogItems: [item],
      geminiApiKey: 'local-key',
    });

    const exported = await snapshots.exportLocal();

    expect(exported).toMatchObject({
      version: 1,
      exportedAt: '2026-11-29T12:00:00.000Z',
      geminiApiKey: 'local-key',
    });
    expect(exported.people).toHaveLength(1);
    expect(exported.logEntries).toHaveLength(2);
    expect(exported.catalogItems).toEqual([item]);
  });

  it('validates and stages normalized snapshots with counts and key presence', async () => {
    const { snapshot: snapshots } = createTestStorage();
    const localId = crypto.randomUUID();
    const remoteId = crypto.randomUUID();
    const entryId = crypto.randomUUID();
    const staged = await snapshots.stage(
      snapshot({
        people: [
          person(localId, 'Cole', '2026-11-29T08:00:00.000Z'),
          person(remoteId, 'Cole', '2026-11-29T09:00:00.000Z'),
        ],
        logEntries: [
          entry(entryId, remoteId, 'Banana', '2026-11-29T09:00:00.000Z'),
          entry(
            crypto.randomUUID(),
            remoteId,
            'Removed',
            '2026-11-29T10:00:00.000Z',
            '2026-11-29T10:00:00.000Z',
          ),
        ],
        geminiApiKey: 'secret',
      }),
    );

    expect(staged.counts).toEqual({
      people: 1,
      logEntries: 2,
      catalogItems: 0,
    });
    expect(staged.hasKey).toBe(true);
    expect(staged.snapshot.people[0]?.id).toBe(localId);
    expect(
      staged.snapshot.logEntries.every((item) => item.personId === localId),
    ).toBe(true);
    expect(staged.snapshot.logEntries[1]?.deletedAt).toBe(
      '2026-11-29T10:00:00.000Z',
    );
  });

  it('rejects invalid snapshots and normalizes duplicate people', async () => {
    const { snapshot: snapshots } = createTestStorage();
    const id = crypto.randomUUID();

    await expect(snapshots.stage({})).rejects.toBeInstanceOf(
      InvalidSnapshotError,
    );
    const normalized = normalizeSnapshot(
      snapshot({
        people: [
          person(id, 'Cole', '2026-11-29T08:00:00.000Z'),
          person(crypto.randomUUID(), 'Cole', '2026-11-29T09:00:00.000Z'),
        ],
      }),
    );
    expect(normalized.people).toHaveLength(1);
    expect(normalized.people[0]?.id).toBe(id);
  });

  it('compares record versions and ignores keys and export timestamps', () => {
    const id = crypto.randomUUID();
    const base = snapshot({
      people: [person(id, 'Cole', '2026-11-29T08:00:00.000Z')],
    });

    expect(
      snapshotsEqual(base, {
        ...base,
        exportedAt: '2030-01-01T00:00:00.000Z',
        geminiApiKey: 'secret',
      }),
    ).toBe(true);
    expect(
      snapshotsEqual(
        base,
        snapshot({
          people: [person(id, 'Cole', '2026-11-29T09:00:00.000Z')],
        }),
      ),
    ).toBe(false);
  });

  it('applies key policy per transport without mutating the snapshot', () => {
    const { snapshot: snapshots } = createTestStorage();
    const keyed = snapshot({
      people: [person(crypto.randomUUID(), 'Cole', '2026-11-29T08:00:00.000Z')],
      geminiApiKey: 'secret',
    });

    expect(
      snapshots.keyPolicy.forTransport(keyed, { carriesSecrets: true }),
    ).toBe(keyed);
    const stripped = snapshots.keyPolicy.forTransport(keyed, {
      carriesSecrets: false,
    });
    expect(stripped).not.toHaveProperty('geminiApiKey');
    expect(keyed.geminiApiKey).toBe('secret');
    expect(snapshots.keyPolicy.hasKey(keyed)).toBe(true);
    expect(snapshots.keyPolicy.hasKey(stripped)).toBe(false);
  });

  it('replaces local data, preserves a key for keyless snapshots, and emits an awaited event', async () => {
    const { storage, snapshot: snapshots } = createTestStorage();
    await seedKey(storage, 'local-key');
    const personId = crypto.randomUUID();
    const events: SnapshotAppliedEvent[] = [];
    let release: (() => void) | undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const unsubscribe = snapshots.subscribe(async (event) => {
      await gate;
      events.push(event);
    });

    const replacement = snapshot({
      people: [person(personId, 'Restored', '2026-11-29T10:00:00.000Z')],
    });
    const applying = snapshots.apply(replacement, { dirty: false });
    await Promise.resolve();
    release?.();
    const outcome = await applying;

    expect(outcome).toMatchObject({
      counts: { people: 1, logEntries: 0, catalogItems: 0 },
      hasKey: true,
      dirty: false,
    });
    expect(outcome.people.map((person) => person.name)).toEqual(['Restored']);
    expect(await storage.settings.readGeminiApiKey()).toBe('local-key');
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      dirty: false,
      outcome,
    });

    unsubscribe();
    await snapshots.replace(
      snapshot({
        people: [person(personId, 'Restored', '2026-11-29T10:00:00.000Z')],
        geminiApiKey: 'restored-key',
      }),
    );
    expect(events).toHaveLength(1);
    expect(await storage.settings.readGeminiApiKey()).toBe('restored-key');
  });

  it('reports no key when applying a keyless snapshot to a fresh store', async () => {
    const { storage, snapshot: snapshots } = createTestStorage();

    const outcome = await snapshots.apply(
      snapshot({
        people: [
          person(crypto.randomUUID(), 'Cole', '2026-11-29T08:00:00.000Z'),
        ],
      }),
      { dirty: true },
    );

    expect(outcome.hasKey).toBe(false);
    expect(await storage.settings.readGeminiApiKey()).toBeNull();
  });

  it('replaces with normalized data and marks user restores dirty', async () => {
    const { storage, snapshot: snapshots } = createTestStorage();
    const localId = crypto.randomUUID();
    const remoteId = crypto.randomUUID();
    const events: SnapshotAppliedEvent[] = [];
    snapshots.subscribe((event) => {
      events.push(event);
    });

    await snapshots.replace(
      snapshot({
        people: [
          person(localId, 'Cole', '2026-11-29T08:00:00.000Z'),
          person(remoteId, 'Cole', '2026-11-29T09:00:00.000Z'),
        ],
        logEntries: [
          entry(
            crypto.randomUUID(),
            remoteId,
            'Oats',
            '2026-11-29T09:00:00.000Z',
          ),
        ],
      }),
    );

    const stored = await storage.snapshot.readAll();
    expect(stored.people).toHaveLength(1);
    expect(stored.people[0]?.id).toBe(localId);
    expect(stored.logEntries[0]?.personId).toBe(localId);
    expect(events[0]?.dirty).toBe(true);
  });
});
