import { DriveAuth, getGoogleClientId } from './drive-auth';
import { GistAuth } from './gist-auth';
import { GitHubGistSnapshotStore } from './github-gist-provider';
import { GoogleDriveSyncProvider } from './google-drive-sync-provider';
import { LocalSnapshotStore, LocalTokenSource } from './local-snapshot-store';
import type {
  CloudTokenSource,
  RemoteSnapshotStore,
} from './remote-snapshot-store';

export type CloudCredential =
  | { kind: 'none' }
  | {
      kind: 'secret';
      label: string;
      hint: string;
      helpLabel: string;
      helpUrl: string;
    };

export interface CloudBackupBackend {
  id: string;
  settingsKey: string;
  name: string;
  summary: string;
  configured: boolean;
  credential: CloudCredential;
  auth: CloudTokenSource;
  remote: RemoteSnapshotStore;
}

const GIST_TOKEN_HELP_URL =
  'https://github.com/settings/tokens/new?scopes=gist&description=twig.log%20backup';

function selectedBackend(): string {
  const configured = (process.env.NEXT_PUBLIC_DRIVE_SYNC_MODE ?? '')
    .trim()
    .toLowerCase();

  if (configured === 'mock' || configured === 'local') {
    return 'local';
  }
  if (configured === 'google') {
    return 'google-drive';
  }
  if (configured === 'gist') {
    return 'github-gist';
  }

  return process.env.NODE_ENV === 'development' ? 'local' : 'github-gist';
}

function createLocalBackend(): CloudBackupBackend {
  return {
    id: 'local',
    settingsKey: 'branz_local_backup',
    name: 'Local Backup',
    summary:
      'Keeps a copy in this browser. This browser syncs only when you press Sync now.',
    configured: true,
    credential: { kind: 'none' },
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
    summary:
      'Keeps a copy in Google Drive. This browser syncs only when you press Sync now.',
    configured: Boolean(getGoogleClientId()),
    credential: { kind: 'none' },
    auth,
    remote: new GoogleDriveSyncProvider(auth),
  };
}

function createGistBackend(): CloudBackupBackend {
  const auth = new GistAuth();
  return {
    id: 'github-gist',
    settingsKey: 'branz_gist_backup',
    name: 'GitHub Gist',
    summary:
      'Keeps an unlisted gist in your GitHub account. It never holds your Gemini key. This browser syncs only when you press Sync now.',
    configured: true,
    credential: {
      kind: 'secret',
      label: 'Personal access token',
      hint: 'A classic token with only the gist scope.',
      helpLabel: 'Create a token',
      helpUrl: GIST_TOKEN_HELP_URL,
    },
    auth,
    remote: new GitHubGistSnapshotStore(auth),
  };
}

export function createCloudBackupBackend(): CloudBackupBackend {
  switch (selectedBackend()) {
    case 'local':
      return createLocalBackend();
    case 'google-drive':
      return createGoogleDriveBackend();
    default:
      return createGistBackend();
  }
}
