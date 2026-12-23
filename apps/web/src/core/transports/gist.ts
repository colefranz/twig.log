import type { StorageSnapshot } from '@branz/contracts';
import type { SnapshotTransportCapability } from '../snapshot';
import { GITHUB_API_URL, githubHeaders } from './github-api';

const GIST_DESCRIPTION = 'twig.log cloud backup';
const GISTS_PER_PAGE = 100;
const MAX_LIST_PAGES = 10;

export const GIST_SNAPSHOT_FILE_NAME = 'twig-log-snapshot.json';

export interface RemoteSnapshotFile {
  id: string;
  modifiedTime: string;
}

export interface CloudTokenSourceOptions {
  interactive?: boolean;
  secret?: string;
}

export interface CloudTokenSource {
  ensureToken(options?: CloudTokenSourceOptions): Promise<string>;
  hasToken(): boolean;
  invalidateToken(): void;
  signOut(): Promise<void>;
}

export class CloudAuthError extends Error {
  readonly interactionRequired: boolean;

  constructor(
    message: string,
    options: { interactionRequired?: boolean } = {},
  ) {
    super(message);
    this.name = 'CloudAuthError';
    this.interactionRequired = options.interactionRequired ?? false;
  }
}

export class GistRequestError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'GistRequestError';
    this.status = status;
  }
}

interface GistFileResponse {
  content?: string;
  truncated?: boolean;
  raw_url?: string;
}

interface GistResponse {
  id?: string;
  updated_at?: string;
  files?: Record<string, GistFileResponse> | null;
}

export interface GistRawTransport extends SnapshotTransportCapability {
  findFile(fileId: string | null): Promise<RemoteSnapshotFile | null>;
  readRaw(fileId: string): Promise<unknown>;
  writeRaw(
    snapshot: StorageSnapshot,
    fileId: string | null,
  ): Promise<RemoteSnapshotFile>;
}

export function createGistRawTransport(
  tokens: CloudTokenSource,
): GistRawTransport {
  async function readGist(
    fileId: string,
    options: { allowMissing?: boolean } = {},
  ): Promise<GistResponse | null> {
    try {
      return await send<GistResponse>(`/gists/${encodeURIComponent(fileId)}`, {
        method: 'GET',
      });
    } catch (error) {
      if (
        options.allowMissing &&
        error instanceof GistRequestError &&
        error.status === 404
      ) {
        return null;
      }
      throw error;
    }
  }

  async function scan(): Promise<RemoteSnapshotFile | null> {
    for (let page = 1; page <= MAX_LIST_PAGES; page += 1) {
      const gists = await send<GistResponse[]>(
        `/gists?per_page=${GISTS_PER_PAGE}&page=${page}`,
        { method: 'GET' },
      );
      const match = gists.find(
        (gist) => gist.files?.[GIST_SNAPSHOT_FILE_NAME] !== undefined,
      );
      if (match) {
        return toFile(match);
      }
      if (gists.length < GISTS_PER_PAGE) {
        return null;
      }
    }
    return null;
  }

  async function create(
    files: Record<string, { content: string }>,
  ): Promise<RemoteSnapshotFile> {
    const gist = await send<GistResponse>('/gists', {
      method: 'POST',
      body: JSON.stringify({
        description: GIST_DESCRIPTION,
        public: false,
        files,
      }),
    });
    return toFile(gist);
  }

  async function update(
    fileId: string,
    files: Record<string, { content: string }>,
  ): Promise<RemoteSnapshotFile> {
    const gist = await send<GistResponse>(
      `/gists/${encodeURIComponent(fileId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ description: GIST_DESCRIPTION, files }),
      },
    );
    return toFile(gist);
  }

  async function readRawContent(rawUrl: string | undefined): Promise<string> {
    if (!rawUrl) {
      throw new Error('GitHub did not return the gist snapshot contents.');
    }

    const response = await fetch(rawUrl);
    if (!response.ok) {
      throw new GistRequestError(
        `GitHub gist download failed (${response.status}).`,
        response.status,
      );
    }
    return response.text();
  }

  async function send<T>(path: string, init: RequestInit): Promise<T> {
    const token = await tokens.ensureToken({ interactive: false });
    const response = await fetch(`${GITHUB_API_URL}${path}`, {
      ...init,
      headers: githubHeaders(token),
    });

    if (response.status === 401) {
      throw new CloudAuthError('GitHub rejected this token.', {
        interactionRequired: true,
      });
    }

    if (response.status === 403) {
      throw new GistRequestError(
        'GitHub refused the request. Check that the token has the gist scope and has not hit its rate limit.',
        403,
      );
    }

    if (!response.ok) {
      throw new GistRequestError(
        `GitHub gist request failed (${response.status}).`,
        response.status,
      );
    }

    return (await response.json()) as T;
  }

  function toFile(gist: GistResponse): RemoteSnapshotFile {
    if (!gist.id || !gist.updated_at) {
      throw new Error('GitHub did not return gist metadata.');
    }
    return { id: gist.id, modifiedTime: gist.updated_at };
  }

  return {
    carriesGeminiKey: false,

    async findFile(fileId) {
      if (fileId) {
        const known = await readGist(fileId, { allowMissing: true });
        if (known) {
          return toFile(known);
        }
      }
      return scan();
    },

    async readRaw(fileId) {
      const gist = await readGist(fileId);
      const file = gist?.files?.[GIST_SNAPSHOT_FILE_NAME];
      if (!file) {
        throw new Error('The gist has no twig.log snapshot.');
      }

      const content =
        file.truncated || file.content === undefined
          ? await readRawContent(file.raw_url)
          : file.content;

      try {
        return JSON.parse(content) as unknown;
      } catch {
        throw new Error('The cloud backup is not a valid twig.log snapshot.');
      }
    },

    async writeRaw(snapshot, fileId) {
      const files = {
        [GIST_SNAPSHOT_FILE_NAME]: {
          content: JSON.stringify(snapshot),
        },
      };

      if (!fileId) {
        return create(files);
      }

      try {
        return await update(fileId, files);
      } catch (error) {
        if (error instanceof GistRequestError && error.status === 404) {
          return create(files);
        }
        throw error;
      }
    },
  };
}
