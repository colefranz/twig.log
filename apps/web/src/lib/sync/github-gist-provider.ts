import { storageSnapshotSchema, type StorageSnapshot } from '@branz/contracts';
import { GITHUB_API_URL, githubHeaders } from './github-api';
import {
  CloudAuthError,
  type CloudTokenSource,
  type RemoteSnapshotFile,
  type RemoteSnapshotStore,
} from './remote-snapshot-store';

const GIST_DESCRIPTION = 'twig.log cloud backup';
const GISTS_PER_PAGE = 100;
const MAX_LIST_PAGES = 10;

export const GIST_SNAPSHOT_FILE_NAME = 'twig-log-snapshot.json';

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

function withoutGeminiKey(snapshot: StorageSnapshot): StorageSnapshot {
  return { ...snapshot, geminiApiKey: undefined };
}

export class GitHubGistSnapshotStore implements RemoteSnapshotStore {
  private readonly tokens: CloudTokenSource;

  constructor(tokens: CloudTokenSource) {
    this.tokens = tokens;
  }

  async findFile(fileId: string | null): Promise<RemoteSnapshotFile | null> {
    if (fileId) {
      const known = await this.readGist(fileId, { allowMissing: true });
      if (known) {
        return this.toFile(known);
      }
    }
    return this.scan();
  }

  async download(fileId: string): Promise<StorageSnapshot> {
    const gist = await this.readGist(fileId);
    const file = gist?.files?.[GIST_SNAPSHOT_FILE_NAME];
    if (!file) {
      throw new Error('The gist has no twig.log snapshot.');
    }

    const content =
      file.truncated || file.content === undefined
        ? await this.readRawContent(file.raw_url)
        : file.content;

    const parsed = storageSnapshotSchema.safeParse(JSON.parse(content));
    if (!parsed.success) {
      throw new Error('The cloud backup is not a valid twig.log snapshot.');
    }
    return parsed.data;
  }

  async upload(
    snapshot: StorageSnapshot,
    fileId: string | null,
  ): Promise<RemoteSnapshotFile> {
    const files = {
      [GIST_SNAPSHOT_FILE_NAME]: {
        content: JSON.stringify(withoutGeminiKey(snapshot)),
      },
    };

    if (!fileId) {
      return this.create(files);
    }

    try {
      return await this.update(fileId, files);
    } catch (error) {
      if (error instanceof GistRequestError && error.status === 404) {
        return this.create(files);
      }
      throw error;
    }
  }

  private async create(
    files: Record<string, { content: string }>,
  ): Promise<RemoteSnapshotFile> {
    const gist = await this.send<GistResponse>('/gists', {
      method: 'POST',
      body: JSON.stringify({
        description: GIST_DESCRIPTION,
        public: false,
        files,
      }),
    });
    return this.toFile(gist);
  }

  private async update(
    fileId: string,
    files: Record<string, { content: string }>,
  ): Promise<RemoteSnapshotFile> {
    const gist = await this.send<GistResponse>(
      `/gists/${encodeURIComponent(fileId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ description: GIST_DESCRIPTION, files }),
      },
    );
    return this.toFile(gist);
  }

  private async scan(): Promise<RemoteSnapshotFile | null> {
    for (let page = 1; page <= MAX_LIST_PAGES; page += 1) {
      const gists = await this.send<GistResponse[]>(
        `/gists?per_page=${GISTS_PER_PAGE}&page=${page}`,
        { method: 'GET' },
      );
      const match = gists.find(
        (gist) => gist.files?.[GIST_SNAPSHOT_FILE_NAME] !== undefined,
      );
      if (match) {
        return this.toFile(match);
      }
      if (gists.length < GISTS_PER_PAGE) {
        return null;
      }
    }
    return null;
  }

  private async readGist(
    fileId: string,
    options: { allowMissing?: boolean } = {},
  ): Promise<GistResponse | null> {
    try {
      return await this.send<GistResponse>(
        `/gists/${encodeURIComponent(fileId)}`,
        { method: 'GET' },
      );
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

  private async readRawContent(rawUrl: string | undefined): Promise<string> {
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

  private async send<T>(path: string, init: RequestInit): Promise<T> {
    const token = await this.tokens.ensureToken({ interactive: false });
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

  private toFile(gist: GistResponse): RemoteSnapshotFile {
    if (!gist.id || !gist.updated_at) {
      throw new Error('GitHub did not return gist metadata.');
    }
    return { id: gist.id, modifiedTime: gist.updated_at };
  }
}
