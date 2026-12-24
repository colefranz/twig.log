'use client';

import {
  createJsonSettings,
  createLocalStorageKeyValue,
  isSettingsError,
} from '@branz/local-first/settings';
import { z } from 'zod';
import {
  GITHUB_API_URL,
  githubHeaders,
} from '../../core/transports/github-api';
import {
  CloudAuthError,
  type CloudTokenSource,
  type CloudTokenSourceOptions,
} from '../../core/transports/gist';

const TOKEN_STORAGE_KEY = 'branz_gist_token';
const VERIFY_PATH = '/gists?per_page=1';

const storedTokenSchema = z.object({
  token: z.string().min(1),
});
type StoredToken = z.infer<typeof storedTokenSchema>;

const storedTokenSettings = createJsonSettings<StoredToken | null>({
  store: createLocalStorageKeyValue(),
  key: TOKEN_STORAGE_KEY,
  fallback: null,
  parse: (value) => storedTokenSchema.parse(value),
  serialize: (value) => JSON.stringify(value),
});

function readStoredToken(): StoredToken | null {
  try {
    return storedTokenSettings.read();
  } catch (error) {
    if (isSettingsError(error)) {
      return null;
    }
    throw error;
  }
}

function writeStoredToken(token: StoredToken): void {
  try {
    storedTokenSettings.write(token);
  } catch (error) {
    if (isSettingsError(error)) {
      return;
    }
    throw error;
  }
}

function clearStoredToken(): void {
  try {
    storedTokenSettings.clear();
  } catch (error) {
    if (isSettingsError(error)) {
      return;
    }
    throw error;
  }
}

async function verifyToken(token: string): Promise<void> {
  let response: Response;
  try {
    response = await fetch(`${GITHUB_API_URL}${VERIFY_PATH}`, {
      headers: githubHeaders(token),
    });
  } catch {
    throw new CloudAuthError('Could not reach GitHub to verify the token.');
  }

  if (response.status === 401) {
    throw new CloudAuthError('GitHub rejected this token.');
  }
  if (response.status === 403) {
    throw new CloudAuthError(
      'GitHub refused this token. Check that it has the gist scope.',
    );
  }
  if (!response.ok) {
    throw new CloudAuthError(`GitHub token check failed (${response.status}).`);
  }
}

export class GistAuth implements CloudTokenSource {
  private token: StoredToken | null | undefined;

  async ensureToken(options: CloudTokenSourceOptions = {}): Promise<string> {
    const secret = options.secret?.trim();
    if (secret) {
      await verifyToken(secret);
      const stored: StoredToken = { token: secret };
      writeStoredToken(stored);
      this.token = stored;
      return secret;
    }

    const stored = this.read();
    if (stored) {
      return stored.token;
    }

    throw new CloudAuthError(
      options.interactive
        ? 'Enter a GitHub personal access token to connect the gist backup.'
        : 'Reconnect the GitHub gist backup to continue syncing.',
      { interactionRequired: true },
    );
  }

  hasToken(): boolean {
    return this.read() !== null;
  }

  invalidateToken(): void {
    this.token = null;
    clearStoredToken();
  }

  async signOut(): Promise<void> {
    this.invalidateToken();
  }

  private read(): StoredToken | null {
    if (this.token === undefined) {
      this.token = readStoredToken();
    }
    return this.token;
  }
}
