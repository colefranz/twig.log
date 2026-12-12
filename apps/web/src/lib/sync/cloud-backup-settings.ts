'use client';

import { z } from 'zod';

export const cloudBackupSettingsSchema = z.object({
  enabled: z.boolean(),
  fileId: z.string().nullable(),
  lastSyncedAt: z.string().nullable(),
  pendingChanges: z.boolean().default(false),
});

export type CloudBackupSettings = z.infer<typeof cloudBackupSettingsSchema>;

export const DISABLED_CLOUD_BACKUP: CloudBackupSettings = Object.freeze({
  enabled: false,
  fileId: null,
  lastSyncedAt: null,
  pendingChanges: false,
});

export interface CloudBackupSettingsStore {
  read(): CloudBackupSettings;
  write(settings: CloudBackupSettings): void;
  clear(): void;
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
