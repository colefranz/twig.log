'use client';

import {
  createJsonSettings,
  createLocalStorageKeyValue,
  isSettingsError,
} from '@branz/local-first/settings';
import {
  cloudBackupSettingsSchema,
  DISABLED_CLOUD_BACKUP,
  type CloudBackupSettings,
  type CloudBackupSettingsStore,
} from '../../core/sync/connection-settings';

export {
  cloudBackupSettingsSchema,
  DISABLED_CLOUD_BACKUP,
  type CloudBackupSettings,
  type CloudBackupSettingsStore,
};

const STALE_STORAGE_KEYS = [
  'branz_drive_sync',
  'branz_drive_token',
  'branz_mock_drive_snapshot',
  'branz_local_backup',
  'gdrive_oauth_state',
];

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

export function createCloudBackupSettingsStore(
  storageKey: string,
): CloudBackupSettingsStore {
  const settings = createJsonSettings<CloudBackupSettings>({
    store: createLocalStorageKeyValue(),
    key: storageKey,
    fallback: DISABLED_CLOUD_BACKUP,
    parse: (value) => cloudBackupSettingsSchema.parse(value),
  });

  return {
    read() {
      try {
        return settings.read();
      } catch (error) {
        if (isSettingsError(error)) {
          return DISABLED_CLOUD_BACKUP;
        }
        throw error;
      }
    },
    write(value) {
      settings.write(value);
    },
    clear() {
      settings.clear();
    },
  };
}
