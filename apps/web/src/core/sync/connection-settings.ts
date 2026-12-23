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
