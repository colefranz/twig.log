import { DriveAuth, getGoogleClientId } from './drive-auth';
import { GoogleDriveSyncProvider } from './google-drive-sync-provider';
import { LocalSnapshotStore, LocalTokenSource } from './local-snapshot-store';
import type {
  CloudTokenSource,
  RemoteSnapshotStore,
} from './remote-snapshot-store';

export interface CloudBackupBackend {
  id: string;
  settingsKey: string;
  name: string;
  configured: boolean;
  auth: CloudTokenSource;
  remote: RemoteSnapshotStore;
}

function usesLocalBackend(): boolean {
  const configured = (process.env.NEXT_PUBLIC_DRIVE_SYNC_MODE ?? '')
    .trim()
    .toLowerCase();

  if (configured === 'mock') {
    return true;
  }
  if (configured === 'google') {
    return false;
  }

  return process.env.NODE_ENV === 'development';
}

function createLocalBackend(): CloudBackupBackend {
  return {
    id: 'local',
    settingsKey: 'branz_local_backup',
    name: 'Local Backup',
    configured: true,
    auth: new LocalTokenSource(),
    remote: new LocalSnapshotStore(),
  };
}

function createGoogleDriveBackend(): CloudBackupBackend {
  const auth = new DriveAuth();
  return {
    id: 'google-drive',
    settingsKey: 'branz_drive_sync',
    name: 'Google Drive',
    configured: Boolean(getGoogleClientId()),
    auth,
    remote: new GoogleDriveSyncProvider(auth),
  };
}

export function createCloudBackupBackend(): CloudBackupBackend {
  return usesLocalBackend() ? createLocalBackend() : createGoogleDriveBackend();
}
