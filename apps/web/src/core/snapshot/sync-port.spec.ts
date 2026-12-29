import 'fake-indexeddb/auto';
import {
  STORAGE_SNAPSHOT_VERSION,
  type StorageSnapshot,
} from '@branz/contracts';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createIndexedDbStorage, type Storage } from '../storage';
import { createSnapshot } from './snapshot';
import { createSnapshotSyncPort } from './sync-port';

function snapshot(overrides: Partial<StorageSnapshot> = {}): StorageSnapshot {
  return {
    version: STORAGE_SNAPSHOT_VERSION,
    exportedAt: '2026-12-01T09:30:00.000Z',
    people: [],
    logEntries: [],
    catalogItems: [],
    ...overrides,
  };
}

function createTestStorage(): {
  storage: Storage;
  snapshot: ReturnType<typeof createSnapshot>;
} {
  const storage = createIndexedDbStorage({
    databaseName: `branz-sync-port-test-${crypto.randomUUID()}`,
  });
  return { storage, snapshot: createSnapshot({ storage }) };
}

afterEach(() => {
  vi.useRealTimers();
});

describe('snapshot sync port', () => {
  it('applies remote snapshots without emitting a local-origin write', async () => {
    const { storage, snapshot: service } = createTestStorage();
    const events: Array<{ origin: string }> = [];
    storage.onWrite((event) => events.push(event));
    const port = createSnapshotSyncPort(service);
    const incoming = snapshot();

    await port.applyRemote(incoming);

    expect(events).toEqual([
      {
        stores: ['people', 'logEntries', 'catalogItems', 'settings'],
        origin: 'remote',
      },
    ]);
    await expect(service.exportLocal()).resolves.toMatchObject({
      people: incoming.people,
      logEntries: incoming.logEntries,
      catalogItems: incoming.catalogItems,
    });
  });

  it('delegates validation, projection, reconciliation, and equality', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-01T10:00:00.000Z'));
    const { snapshot: service } = createTestStorage();
    const port = createSnapshotSyncPort(service);
    const first = snapshot({ geminiApiKey: 'secret' });
    const second = snapshot({
      exportedAt: '2026-12-02T09:30:00.000Z',
      geminiApiKey: 'other-secret',
    });

    expect(port.validate(first)).toEqual(service.validate(first));
    expect(port.normalize(first)).toEqual(service.normalize(first));
    expect(port.equal(first, service.normalize(first))).toBe(true);
    expect(port.reconcile(first, second)).toEqual(
      service.reconcile(first, second),
    );
    expect(port.projectForTransport(first, { carriesSecrets: false })).toEqual(
      service.keyPolicy.forTransport(first, { carriesSecrets: false }),
    );
  });
});
