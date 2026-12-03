import { describe, expect, it, vi } from 'vitest';
import { createDriveSyncBackend } from './drive-backend';
import { MockDriveSnapshotStore, type KeyValueStorage } from './mock-drive';

function memoryStorage(): KeyValueStorage {
  const values = new Map<string, string>();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => {
      values.set(key, value);
    },
    removeItem: (key) => {
      values.delete(key);
    },
  };
}

const snapshot = {
  version: 1 as const,
  exportedAt: '2026-12-01T00:00:00.000Z',
  people: [],
  logEntries: [],
  catalogItems: [],
};

describe('mock Drive', () => {
  it('round-trips snapshots through the mock store', async () => {
    const store = new MockDriveSnapshotStore(memoryStorage());

    expect(await store.findFile()).toBeNull();

    const uploaded = await store.upload(snapshot, null);

    expect(await store.findFile()).toEqual({
      id: uploaded.id,
      modifiedTime: uploaded.modifiedTime,
    });
    expect(await store.download(uploaded.id)).toEqual(snapshot);
  });

  it('selects the backend from the environment', () => {
    process.env.NEXT_PUBLIC_DRIVE_SYNC_MODE = 'mock';
    try {
      const backend = createDriveSyncBackend();
      expect(backend.name).toBe('Mock Drive');
      expect(backend.configured).toBe(true);
    } finally {
      delete process.env.NEXT_PUBLIC_DRIVE_SYNC_MODE;
    }
  });

  it('defaults to the mock backend in development', () => {
    vi.stubEnv('NEXT_PUBLIC_DRIVE_SYNC_MODE', '');
    vi.stubEnv('NODE_ENV', 'development');
    try {
      expect(createDriveSyncBackend().name).toBe('Mock Drive');
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
