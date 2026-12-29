import type { WebStorageLike } from '@branz/local-first/settings';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  GIST_CONNECTION_KEY,
  createGistConnectionStore,
  removeStaleCloudBackupKeys,
} from './gist-connection';

function memoryStorage(): WebStorageLike & {
  readonly data: Map<string, string>;
} {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
    removeItem: (key) => {
      data.delete(key);
    },
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('gist connection store', () => {
  it('reads, writes, and clears the connection outside snapshots', () => {
    const storage = memoryStorage();
    const store = createGistConnectionStore({ storage });

    expect(store.read()).toBeNull();

    store.write({ token: 'secret', gistId: null });
    expect(store.read()).toEqual({ token: 'secret', gistId: null });
    expect(storage.data.get(GIST_CONNECTION_KEY)).toContain('secret');

    store.write({ token: 'secret', gistId: 'gist-1' });
    expect(store.read()).toEqual({ token: 'secret', gistId: 'gist-1' });

    store.clear();
    expect(store.read()).toBeNull();
  });

  it('migrates legacy token and backup keys into the connection store', () => {
    const storage = memoryStorage();
    storage.data.set(
      'branz_gist_token',
      JSON.stringify({ token: 'legacy-token' }),
    );
    storage.data.set(
      'branz_gist_backup',
      JSON.stringify({
        enabled: true,
        fileId: 'legacy-gist',
        lastSyncedAt: null,
        pendingChanges: false,
      }),
    );
    const store = createGistConnectionStore({ storage });

    expect(store.read()).toEqual({
      token: 'legacy-token',
      gistId: 'legacy-gist',
    });
    expect(JSON.parse(storage.data.get(GIST_CONNECTION_KEY) ?? 'null')).toEqual(
      { token: 'legacy-token', gistId: 'legacy-gist' },
    );
    expect(storage.data.has('branz_gist_token')).toBe(false);
    expect(storage.data.has('branz_gist_backup')).toBe(false);
  });

  it('migrates a legacy token without a backup into a null gist id', () => {
    const storage = memoryStorage();
    storage.data.set(
      'branz_gist_token',
      JSON.stringify({ token: 'legacy-token' }),
    );

    expect(createGistConnectionStore({ storage }).read()).toEqual({
      token: 'legacy-token',
      gistId: null,
    });
  });

  it('treats read failures as not connected and propagates write failures', () => {
    const failingRead: WebStorageLike = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => undefined,
      removeItem: () => undefined,
    };
    expect(
      createGistConnectionStore({ storage: failingRead }).read(),
    ).toBeNull();

    const failingWrite: WebStorageLike = {
      getItem: () => null,
      setItem: () => {
        throw new Error('full');
      },
      removeItem: () => undefined,
    };
    expect(() =>
      createGistConnectionStore({ storage: failingWrite }).write({
        token: 'secret',
        gistId: null,
      }),
    ).toThrow();
  });

  it('removes stale legacy cloud-backup keys', () => {
    const local = new Map<string, string>([
      ['branz_drive_token', 'old'],
      ['branz_gist_connection', 'keep'],
    ]);
    const session = new Map<string, string>([['gdrive_oauth_state', 'old']]);
    const storage = {
      localStorage: {
        getItem: (key: string) => local.get(key) ?? null,
        setItem: () => undefined,
        removeItem: (key: string) => local.delete(key),
      },
      sessionStorage: {
        getItem: (key: string) => session.get(key) ?? null,
        setItem: () => undefined,
        removeItem: (key: string) => session.delete(key),
      },
    };
    vi.stubGlobal('window', storage);

    removeStaleCloudBackupKeys();

    expect(local.has('branz_drive_token')).toBe(false);
    expect(local.get('branz_gist_connection')).toBe('keep');
    expect(session.has('gdrive_oauth_state')).toBe(false);
  });
});
