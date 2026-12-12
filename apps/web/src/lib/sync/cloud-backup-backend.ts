import { GistAuth } from './gist-auth';
import { GitHubGistSnapshotStore } from './github-gist-provider';
import type {
  CloudTokenSource,
  RemoteSnapshotStore,
} from './remote-snapshot-store';

export interface CloudCredential {
  label: string;
  hint: string;
  helpLabel: string;
  helpUrl: string;
}

export interface CloudBackupBackend {
  settingsKey: string;
  name: string;
  summary: string;
  credential: CloudCredential;
  auth: CloudTokenSource;
  remote: RemoteSnapshotStore;
}

const GIST_TOKEN_HELP_URL =
  'https://github.com/settings/tokens/new?scopes=gist&description=twig.log%20backup';

export function createCloudBackupBackend(): CloudBackupBackend {
  const auth = new GistAuth();
  return {
    settingsKey: 'branz_gist_backup',
    name: 'GitHub Gist',
    summary:
      'Add a personal access token once and every change is backed up automatically to an unlisted gist in your GitHub account. It never holds your Gemini key.',
    credential: {
      label: 'Personal access token',
      hint: 'A classic token with only the gist scope. Backup starts as soon as you connect.',
      helpLabel: 'Create a token',
      helpUrl: GIST_TOKEN_HELP_URL,
    },
    auth,
    remote: new GitHubGistSnapshotStore(auth),
  };
}
