import { afterEach, describe, expect, it, vi } from 'vitest';
import type { StorageSnapshot } from '@branz/contracts';
import {
  GIST_SNAPSHOT_FILE_NAME,
  GitHubGistSnapshotStore,
} from './github-gist-provider';
import { CloudAuthError } from './remote-snapshot-store';

const snapshot: StorageSnapshot = {
  version: 1,
  exportedAt: '2026-12-12T09:00:00.000Z',
  people: [],
  logEntries: [],
  catalogItems: [],
  geminiApiKey: 'gemini-secret',
};

const gistMetadata = {
  id: 'gist-1',
  updated_at: '2026-12-12T10:00:00.000Z',
};

function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
    text: () => Promise.resolve(JSON.stringify(body)),
  } as Response;
}

function tokenSource() {
  return {
    ensureToken: () => Promise.resolve('github-token'),
    hasToken: () => true,
    invalidateToken: () => undefined,
    signOut: () => Promise.resolve(),
  };
}

function store() {
  return new GitHubGistSnapshotStore(tokenSource());
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('GitHubGistSnapshotStore', () => {
  it('creates a secret gist without the Gemini key when none exists', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse([]))
      .mockResolvedValueOnce(jsonResponse(gistMetadata, 201));
    vi.stubGlobal('fetch', fetchMock);

    const remote = store();
    expect(await remote.findFile(null)).toBeNull();

    const file = await remote.upload(snapshot, null);

    expect(file).toEqual({
      id: 'gist-1',
      modifiedTime: '2026-12-12T10:00:00.000Z',
    });

    const [url, init] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(url).toBe('https://api.github.com/gists');
    expect(init.method).toBe('POST');
    const body = JSON.parse(init.body as string);
    expect(body.public).toBe(false);
    const content = JSON.parse(body.files[GIST_SNAPSHOT_FILE_NAME].content);
    expect(content.geminiApiKey).toBeUndefined();
  });

  it('finds, downloads, and updates the existing gist', async () => {
    const stored = {
      ...gistMetadata,
      files: {
        [GIST_SNAPSHOT_FILE_NAME]: {
          content: JSON.stringify({ ...snapshot, geminiApiKey: undefined }),
        },
      },
    };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(stored))
      .mockResolvedValueOnce(jsonResponse(stored))
      .mockResolvedValueOnce(jsonResponse(gistMetadata));
    vi.stubGlobal('fetch', fetchMock);

    const remote = store();

    expect(await remote.findFile('gist-1')).toEqual({
      id: 'gist-1',
      modifiedTime: '2026-12-12T10:00:00.000Z',
    });
    expect((await remote.download('gist-1')).people).toEqual([]);
    await remote.upload(snapshot, 'gist-1');

    const [url, init] = fetchMock.mock.calls[2] as [string, RequestInit];
    expect(url).toBe('https://api.github.com/gists/gist-1');
    expect(init.method).toBe('PATCH');
  });

  it('downloads the raw file when GitHub truncates the content', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({
          ...gistMetadata,
          files: {
            [GIST_SNAPSHOT_FILE_NAME]: {
              truncated: true,
              raw_url: 'https://gist.githubusercontent.com/raw/gist-1',
            },
          },
        }),
      )
      .mockResolvedValueOnce(jsonResponse(snapshot));
    vi.stubGlobal('fetch', fetchMock);

    const downloaded = await store().download('gist-1');

    expect(downloaded.people).toEqual([]);
    expect(fetchMock.mock.calls[1][0]).toBe(
      'https://gist.githubusercontent.com/raw/gist-1',
    );
  });

  it('reports a rejected token as an auth error', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({}, 401)));

    await expect(store().findFile(null)).rejects.toBeInstanceOf(CloudAuthError);
  });
});
