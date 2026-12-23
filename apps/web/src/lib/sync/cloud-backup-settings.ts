'use client';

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
  return {
    read(): CloudBackupSettings {
      if (typeof window === 'undefined') {
        return DISABLED_CLOUD_BACKUP;
      }

      try {
        const parsed = cloudBackupSettingsSchema.safeParse(
          JSON.parse(window.localStorage.getItem(storageKey) ?? 'null'),
        );
        return parsed.success ? parsed.data : DISABLED_CLOUD_BACKUP;
      } catch {
        return DISABLED_CLOUD_BACKUP;
      }
    },

    write(settings: CloudBackupSettings): void {
      window.localStorage.setItem(storageKey, JSON.stringify(settings));
    },

    clear(): void {
      window.localStorage.removeItem(storageKey);
    },
  };
}
