'use client';

import { z } from 'zod';

const STORAGE_KEY = 'branz_drive_sync';
const SETTINGS_EVENT = 'branz-drive-sync-change';

export const driveSyncSettingsSchema = z.object({
  enabled: z.boolean(),
  fileId: z.string().nullable(),
  lastSyncedAt: z.string().nullable(),
  pendingChanges: z.boolean().default(false),
});
export type DriveSyncSettings = z.infer<typeof driveSyncSettingsSchema>;

export const DISABLED_DRIVE_SYNC: DriveSyncSettings = Object.freeze({
  enabled: false,
  fileId: null,
  lastSyncedAt: null,
  pendingChanges: false,
});

export interface DriveSyncSettingsStore {
  read(): DriveSyncSettings;
  write(settings: DriveSyncSettings): void;
  clear(): void;
}

export function readDriveSyncSettings(): DriveSyncSettings {
  if (typeof window === 'undefined') {
    return DISABLED_DRIVE_SYNC;
  }

  try {
    const parsed = driveSyncSettingsSchema.safeParse(
      JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? 'null'),
    );
    return parsed.success ? parsed.data : DISABLED_DRIVE_SYNC;
  } catch {
    return DISABLED_DRIVE_SYNC;
  }
}

export function writeDriveSyncSettings(settings: DriveSyncSettings): void {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  window.dispatchEvent(new Event(SETTINGS_EVENT));
}

export function clearDriveSyncSettings(): void {
  window.localStorage.removeItem(STORAGE_KEY);
  window.dispatchEvent(new Event(SETTINGS_EVENT));
}

export const localDriveSyncSettings: DriveSyncSettingsStore = {
  read: readDriveSyncSettings,
  write: writeDriveSyncSettings,
  clear: clearDriveSyncSettings,
};
