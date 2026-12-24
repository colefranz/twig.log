import 'fake-indexeddb/auto';
import { describe, expect, it, vi } from 'vitest';
import { createIndexedDbStorage } from './storage';
import {
  CATALOG_ITEMS_STORE,
  DATABASE_NAME,
  LOG_ENTRIES_STORE,
  PEOPLE_STORE,
  SETTINGS_STORE,
} from './database';
import { V2_CONTENTS_FIXTURE, V2_SCHEMA_FIXTURE } from './v2-fixture';

function databaseName(): string {
  return `branz-core-storage-test-${crypto.randomUUID()}`;
}

function copyContents(): typeof V2_CONTENTS_FIXTURE {
  return structuredClone(V2_CONTENTS_FIXTURE);
}

function openDatabaseSchema(name: string): Promise<{
  version: number;
  stores: {
    name: string;
    keyPath: string | string[] | null;
    indexes: { name: string; keyPath: string | string[]; unique: boolean }[];
  }[];
}> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(name);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const database = request.result;
      const stores = [...database.objectStoreNames].sort().map((storeName) => {
        const transaction = database.transaction(storeName, 'readonly');
        const store = transaction.objectStore(storeName);
        const indexes = [...store.indexNames].sort().map((indexName) => {
          const index = store.index(indexName);
          return {
            name: indexName,
            keyPath: index.keyPath,
            unique: index.unique,
          };
        });
        return {
          name: storeName,
          keyPath: store.keyPath,
          indexes,
        };
      });
      const version = database.version;
      database.close();
      resolve({ version, stores });
    };
  });
}

function sorted<T extends { id: string }>(records: readonly T[]): T[] {
  return [...records].sort((left, right) => left.id.localeCompare(right.id));
}

describe('createIndexedDbStorage physical contracts', () => {
  it('opens the unchanged v2 database schema', async () => {
    expect(DATABASE_NAME).toBe(V2_SCHEMA_FIXTURE.databaseName);

    const name = databaseName();
    const storage = createIndexedDbStorage({ databaseName: name });
    await storage.settings.readGeminiApiKey();

    const schema = await openDatabaseSchema(name);
    expect(schema).toEqual({
      version: V2_SCHEMA_FIXTURE.version,
      stores: V2_SCHEMA_FIXTURE.stores,
    });
    expect([
      PEOPLE_STORE,
      LOG_ENTRIES_STORE,
      CATALOG_ITEMS_STORE,
      SETTINGS_STORE,
    ]).toEqual(['people', 'logEntries', 'catalogItems', 'settings']);
  });

  it('exposes a monotonic clock and uuids', () => {
    const now = new Date('2026-11-29T18:00:00.000Z');
    const storage = createIndexedDbStorage({
      databaseName: databaseName(),
      now: () => now,
    });

    const first = storage.clock.nextTimestamp();
    const second = storage.clock.nextTimestamp();
    const id = storage.clock.createId();

    expect(storage.clock.now()).toEqual(now);
    expect(first).toBe('2026-11-29T18:00:00.000Z');
    expect(second).toBe('2026-11-29T18:00:00.001Z');
    expect(id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });

  it('reads and writes raw people records including tombstones', async () => {
    const name = databaseName();
    const storage = createIndexedDbStorage({ databaseName: name });
    const contents = copyContents();
    const deleted = {
      ...contents.people[0]!,
      id: '55555555-5555-4555-8555-555555555555',
      name: 'Deleted',
      nameKey: 'deleted',
      deletedAt: '2026-11-29T10:00:00.000Z',
    };

    await storage.people.write(async (transaction) => {
      await transaction.people.put(contents.people[0]!);
      await transaction.people.put(deleted);
    });

    const second = createIndexedDbStorage({ databaseName: name });
    const result = await second.people.read(async (people) => ({
      all: await people.list(),
      byId: await people.get(contents.people[0]!.id),
      byName: await people.getByNameKey('cole'),
      missing: await people.get('00000000-0000-4000-8000-000000000000'),
    }));

    expect(sorted(result.all)).toEqual(sorted([contents.people[0]!, deleted]));
    expect(result.byId).toEqual(contents.people[0]);
    expect(result.byName).toEqual(contents.people[0]);
    expect(result.missing).toBeNull();
  });

  it('writes people and journal records in one atomic transaction', async () => {
    const storage = createIndexedDbStorage({ databaseName: databaseName() });
    const contents = copyContents();

    await storage.people
      .write(async (transaction) => {
        await transaction.people.put(contents.people[0]!);
        await transaction.journal.logs.put(contents.logEntries[0]!);
        throw new Error('rollback');
      })
      .catch(() => undefined);

    const result = await storage.journal.read(async (transaction) => ({
      people: await transaction.people.list(),
      logs: await transaction.logs.getByPerson(contents.people[0]!.id),
    }));

    expect(result).toEqual({ people: [], logs: [] });
  });

  it('reads and writes journal records, dates, ranges, and catalog names', async () => {
    const storage = createIndexedDbStorage({ databaseName: databaseName() });
    const contents = copyContents();
    const [logEntry, deletedLogEntry] = contents.logEntries;
    const earlier = {
      ...logEntry!,
      id: '66666666-6666-4666-8666-666666666666',
      loggedDate: '2026-11-28',
      loggedAt: '2026-11-28T08:00:00.000Z',
      name: 'Earlier',
    };
    const later = {
      ...logEntry!,
      id: '77777777-7777-4777-8777-777777777777',
      loggedDate: '2026-11-30',
      loggedAt: '2026-11-30T08:00:00.000Z',
      name: 'Later',
    };

    await storage.people.write(async (transaction) => {
      await transaction.people.put(contents.people[0]!);
    });
    await storage.journal.write(async (transaction) => {
      await transaction.logs.add(earlier);
      await transaction.logs.add(logEntry!);
      await transaction.logs.add(deletedLogEntry!);
      await transaction.logs.add(later);
      await transaction.catalog.add(contents.catalogItems[0]!);
    });

    const result = await storage.journal.read(async (transaction) => ({
      person: await transaction.people.get(contents.people[0]!.id),
      byId: await transaction.logs.get(logEntry!.id),
      byPerson: await transaction.logs.getByPerson(contents.people[0]!.id),
      byDate: await transaction.logs.getByPersonDate(
        contents.people[0]!.id,
        '2026-11-29',
      ),
      byRange: await transaction.logs.getByPersonRange(
        contents.people[0]!.id,
        '2026-11-28',
        '2026-11-30',
      ),
      catalog: await transaction.catalog.getByPerson(contents.people[0]!.id),
      catalogByName: await transaction.catalog.getByName(
        contents.people[0]!.id,
        'oats',
      ),
      catalogMissing: await transaction.catalog.getByName(
        contents.people[0]!.id,
        'missing',
      ),
    }));

    expect(result.person).toEqual(contents.people[0]);
    expect(result.byId).toEqual(logEntry);
    expect(sorted(result.byPerson)).toEqual(
      sorted([earlier, logEntry!, deletedLogEntry!, later]),
    );
    expect(sorted(result.byDate)).toEqual(
      sorted([logEntry!, deletedLogEntry!]),
    );
    expect(result.byRange.map((entry) => entry.id).sort()).toEqual(
      [earlier.id, logEntry!.id, deletedLogEntry!.id, later.id].sort(),
    );
    expect(result.catalog).toEqual(contents.catalogItems);
    expect(result.catalogByName).toEqual(contents.catalogItems[0]);
    expect(result.catalogMissing).toBeNull();
  });

  it('rolls back a failed journal write', async () => {
    const storage = createIndexedDbStorage({ databaseName: databaseName() });
    const contents = copyContents();

    await expect(
      storage.journal.write(async (transaction) => {
        await transaction.logs.add(contents.logEntries[0]!);
        await transaction.catalog.add(contents.catalogItems[0]!);
        throw new Error('rollback');
      }),
    ).rejects.toThrow('rollback');

    const result = await storage.journal.read(async (transaction) => ({
      logs: await transaction.logs.getByPerson(contents.people[0]!.id),
      catalog: await transaction.catalog.getByPerson(contents.people[0]!.id),
    }));
    expect(result).toEqual({ logs: [], catalog: [] });
  });

  it('reads, upserts, and removes the Gemini key setting', async () => {
    const storage = createIndexedDbStorage({ databaseName: databaseName() });

    expect(await storage.settings.readGeminiApiKey()).toBeNull();
    await storage.settings.writeGeminiApiKey('  test-key  ');
    expect(await storage.settings.readGeminiApiKey()).toBe('test-key');
    await storage.settings.writeGeminiApiKey(null);
    expect(await storage.settings.readGeminiApiKey()).toBeNull();
  });

  it('reads and replaces whole-store snapshot contents', async () => {
    const name = databaseName();
    const storage = createIndexedDbStorage({ databaseName: name });
    const contents = copyContents();

    await storage.snapshot.writeAll(contents);
    const first = await storage.snapshot.readAll();

    expect(sorted(first.people)).toEqual(sorted(contents.people));
    expect(sorted(first.logEntries)).toEqual(sorted(contents.logEntries));
    expect(sorted(first.catalogItems)).toEqual(sorted(contents.catalogItems));
    expect(first.geminiApiKey).toBe(contents.geminiApiKey);

    const replacement = {
      people: [],
      logEntries: [contents.logEntries[0]!],
      catalogItems: [],
      geminiApiKey: null,
    };
    await storage.snapshot.writeAll(replacement);
    const second = await createIndexedDbStorage({
      databaseName: name,
    }).snapshot.readAll();

    expect(second.people).toEqual([]);
    expect(second.catalogItems).toEqual([]);
    expect(second.logEntries).toEqual([contents.logEntries[0]]);
    expect(second.geminiApiKey).toBe(contents.geminiApiKey);
  });

  it('notifies once per committed write and never for reads', async () => {
    const onWrite = vi.fn();
    const storage = createIndexedDbStorage({
      databaseName: databaseName(),
      onWrite,
    });
    const contents = copyContents();

    await storage.journal.write(async (transaction) => {
      await transaction.logs.add(contents.logEntries[0]!);
    });
    await storage.journal.read((transaction) =>
      transaction.logs.getByPerson(contents.people[0]!.id),
    );
    await storage.journal
      .write(async (transaction) => {
        await transaction.logs.add({
          ...contents.logEntries[0]!,
          id: '88888888-8888-4888-8888-888888888888',
        });
        throw new Error('rollback');
      })
      .catch(() => undefined);

    expect(onWrite).toHaveBeenCalledOnce();
    expect(onWrite).toHaveBeenCalledWith({
      stores: [PEOPLE_STORE, LOG_ENTRIES_STORE, CATALOG_ITEMS_STORE],
      origin: 'local',
    });
  });
});
