import { describe, expect, it, vi } from 'vitest';
import { createCloudBackupBackend } from './cloud-backup-backend';
import {
  LocalSnapshotStore,
  type KeyValueStorage,
} from './local-snapshot-store';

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

describe('local snapshot store', () => {
  it('round-trips snapshots through the local store', async () => {
    const store = new LocalSnapshotStore(memoryStorage());

    expect(await store.findFile()).toBeNull();

    const uploaded = await store.upload(snapshot, null);

    expect(await store.findFile()).toEqual({
      id: uploaded.id,
      modifiedTime: uploaded.modifiedTime,
    });
    expect(await store.download(uploaded.id)).toEqual(snapshot);
  });

  it('selects the local backend from the environment', () => {
    vi.stubEnv('NEXT_PUBLIC_DRIVE_SYNC_MODE', 'mock');
    try {
      expect(createCloudBackupBackend().name).toBe('Local Backup');
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it('defaults to the local backend in development', () => {
    vi.stubEnv('NEXT_PUBLIC_DRIVE_SYNC_MODE', '');
    vi.stubEnv('NODE_ENV', 'development');
    try {
      expect(createCloudBackupBackend().name).toBe('Local Backup');
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
