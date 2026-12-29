import { GistError } from '@branz/local-first/gist';
import { SettingsError } from '@branz/local-first/settings';
import { describe, expect, it } from 'vitest';
import { InvalidSnapshotError } from '../../core/snapshot';
import {
  SYNC_AUTH_ERROR,
  SYNC_GENERIC_ERROR,
  SYNC_INVALID_SNAPSHOT_ERROR,
  SYNC_OFFLINE_ERROR,
  SYNC_SETTINGS_ERROR,
  gistSyncErrorMessage,
} from './messages';

describe('gistSyncErrorMessage', () => {
  it('maps typed failures to distinct app messages', () => {
    expect(gistSyncErrorMessage(new GistError('auth', 'raw auth text'))).toBe(
      SYNC_AUTH_ERROR,
    );
    expect(
      gistSyncErrorMessage(new GistError('network', 'raw network text')),
    ).toBe(SYNC_OFFLINE_ERROR);
    expect(
      gistSyncErrorMessage(new GistError('invalid-json', 'raw json text')),
    ).toBe(SYNC_INVALID_SNAPSHOT_ERROR);
    expect(gistSyncErrorMessage(new InvalidSnapshotError())).toBe(
      SYNC_INVALID_SNAPSHOT_ERROR,
    );
    expect(gistSyncErrorMessage(new SettingsError('storage-write'))).toBe(
      SYNC_SETTINGS_ERROR,
    );
    expect(gistSyncErrorMessage(new Error('raw unexpected text'))).toBe(
      SYNC_GENERIC_ERROR,
    );
  });

  it('maps request failures to the generic message without raw text', () => {
    const message = gistSyncErrorMessage(
      new GistError('request', 'secret raw response'),
    );
    expect(message).toBe(SYNC_GENERIC_ERROR);
    expect(message).not.toContain('secret');
  });
});
