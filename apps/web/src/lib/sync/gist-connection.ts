import {
  createJsonSettings,
  createLocalStorageKeyValue,
  type KeyValueStore,
  type WebStorageLike,
} from '@branz/local-first/settings';
import { z } from 'zod';

export const GIST_CONNECTION_KEY = 'branz_gist_connection';

const LEGACY_TOKEN_KEY = 'branz_gist_token';
const LEGACY_BACKUP_KEY = 'branz_gist_backup';

const STALE_STORAGE_KEYS = [
  'branz_drive_sync',
  'branz_drive_token',
  'branz_mock_drive_snapshot',
  'branz_local_backup',
  'gdrive_oauth_state',
];

const gistConnectionSchema = z.object({
  token: z.string().min(1),
  gistId: z.string().min(1).nullable(),
});

const legacyTokenSchema = z.object({
  token: z.string().min(1),
});

const legacyBackupSchema = z.object({
  fileId: z.string().nullable().optional(),
});

export type GistConnection = z.infer<typeof gistConnectionSchema>;

export interface GistConnectionStore {
  read(): GistConnection | null;
  write(connection: GistConnection): void;
  clear(): void;
}

export interface GistConnectionStoreOptions {
  readonly storage?: WebStorageLike;
}

function parseConnection(value: unknown): GistConnection | null {
  const parsed = gistConnectionSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

function parseLegacyJson(raw: string | null): unknown {
  if (raw === null) {
    return null;
  }
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function removeStaleCloudBackupKeys(): void {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    for (const key of STALE_STORAGE_KEYS) {
      window.localStorage.removeItem(key);
      window.sessionStorage.removeItem(key);
    }
  } catch {
    return;
  }
}

function migrateLegacyConnection(
  keyValue: KeyValueStore,
  write: (connection: GistConnection) => void,
): GistConnection | null {
  const tokenRaw = keyValue.get(LEGACY_TOKEN_KEY);
  const backupRaw = keyValue.get(LEGACY_BACKUP_KEY);
  if (tokenRaw === null && backupRaw === null) {
    return null;
  }

  const token = legacyTokenSchema.safeParse(parseLegacyJson(tokenRaw));
  if (!token.success) {
    keyValue.remove(LEGACY_TOKEN_KEY);
    keyValue.remove(LEGACY_BACKUP_KEY);
    return null;
  }

  const backup = legacyBackupSchema.safeParse(parseLegacyJson(backupRaw));
  const fileId = backup.success ? backup.data.fileId : null;
  const connection: GistConnection = {
    token: token.data.token,
    gistId: fileId && fileId.length > 0 ? fileId : null,
  };

  write(connection);
  keyValue.remove(LEGACY_TOKEN_KEY);
  keyValue.remove(LEGACY_BACKUP_KEY);
  return connection;
}

export function createGistConnectionStore(
  options: GistConnectionStoreOptions = {},
): GistConnectionStore {
  const keyValue = createLocalStorageKeyValue({ storage: options.storage });
  const settings = createJsonSettings<GistConnection | null>({
    store: keyValue,
    key: GIST_CONNECTION_KEY,
    parse: parseConnection,
    fallback: null,
  });

  return {
    read() {
      try {
        const stored = settings.read();
        if (stored) {
          return stored;
        }
        return migrateLegacyConnection(keyValue, (connection) => {
          settings.write(connection);
        });
      } catch {
        return null;
      }
    },

    write(connection) {
      settings.write(connection);
    },

    clear() {
      settings.clear();
    },
  };
}
