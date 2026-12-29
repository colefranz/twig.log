import { isGistError } from '@branz/local-first/gist';
import { isSettingsError } from '@branz/local-first/settings';
import { InvalidSnapshotError } from '../../core/snapshot';

export const SYNC_AUTH_ERROR =
  'GitHub authentication failed. Reconnect with a new token.';
export const SYNC_OFFLINE_ERROR =
  'Could not reach GitHub. Check your connection and try again.';
export const SYNC_INVALID_SNAPSHOT_ERROR =
  'The sync snapshot is not valid. Nothing was uploaded.';
export const SYNC_SETTINGS_ERROR =
  'Sync settings are unavailable in this browser.';
export const SYNC_GENERIC_ERROR =
  'Sync could not be completed. Please try again.';
export const SYNC_EMPTY_TOKEN_ERROR = 'Enter a GitHub token.';
export const SYNC_UNAVAILABLE_ERROR = 'Sync is not available right now.';

export function gistSyncErrorMessage(error: unknown): string {
  if (isGistError(error)) {
    if (error.reason === 'auth') {
      return SYNC_AUTH_ERROR;
    }
    if (error.reason === 'network') {
      return SYNC_OFFLINE_ERROR;
    }
    if (
      error.reason === 'invalid-json' ||
      error.reason === 'invalid-response'
    ) {
      return SYNC_INVALID_SNAPSHOT_ERROR;
    }
    return SYNC_GENERIC_ERROR;
  }
  if (error instanceof InvalidSnapshotError) {
    return SYNC_INVALID_SNAPSHOT_ERROR;
  }
  if (isSettingsError(error)) {
    return SYNC_SETTINGS_ERROR;
  }
  return SYNC_GENERIC_ERROR;
}
