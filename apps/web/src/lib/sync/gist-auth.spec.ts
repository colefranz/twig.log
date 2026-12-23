import { afterEach, describe, expect, it, vi } from 'vitest';
import { CloudAuthError } from '../../core/transports/gist';
import { GistAuth } from './gist-auth';

function stubStorage(): Map<string, string> {
  const values = new Map<string, string>();
  vi.stubGlobal('window', {
    localStorage: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
      removeItem: (key: string) => values.delete(key),
    },
  });
  return values;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe('GistAuth', () => {
  it('verifies and keeps a supplied token', async () => {
    const storage = stubStorage();
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    vi.stubGlobal('fetch', fetchMock);

    const auth = new GistAuth();

    await expect(
      auth.ensureToken({ interactive: true, secret: 'ghp_token' }),
    ).resolves.toBe('ghp_token');

    expect(auth.hasToken()).toBe(true);
    expect(storage.get('branz_gist_token')).toBe(
      JSON.stringify({ token: 'ghp_token' }),
    );

    await expect(auth.ensureToken({ interactive: false })).resolves.toBe(
      'ghp_token',
    );
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('clears the token when it is invalidated', async () => {
    stubStorage();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: true, status: 200 }),
    );

    const auth = new GistAuth();
    await auth.ensureToken({ interactive: true, secret: 'ghp_token' });

    auth.invalidateToken();

    expect(auth.hasToken()).toBe(false);
  });

  it('asks for a token when none is stored', async () => {
    stubStorage();

    await expect(
      new GistAuth().ensureToken({ interactive: true }),
    ).rejects.toBeInstanceOf(CloudAuthError);
  });
});
