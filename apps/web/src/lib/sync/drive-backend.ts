import {
  DriveAuth,
  getGoogleClientId,
  type DriveTokenSource,
} from './drive-auth';
import {
  GoogleDriveSyncProvider,
  type RemoteSnapshotStore,
} from './google-drive-sync-provider';
import { MockDriveSnapshotStore, MockDriveTokenSource } from './mock-drive';

export type DriveSyncBackendName = 'Google Drive' | 'Mock Drive';

export interface DriveSyncBackend {
  name: DriveSyncBackendName;
  configured: boolean;
  auth: DriveTokenSource;
  remote: RemoteSnapshotStore;
}

function shouldUseMockDrive(): boolean {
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

export function createDriveSyncBackend(): DriveSyncBackend {
  if (shouldUseMockDrive()) {
    return {
      name: 'Mock Drive',
      configured: true,
      auth: new MockDriveTokenSource(),
      remote: new MockDriveSnapshotStore(),
    };
  }

  const auth = new DriveAuth();
  return {
    name: 'Google Drive',
    configured: Boolean(getGoogleClientId()),
    auth,
    remote: new GoogleDriveSyncProvider(auth),
  };
}
