'use client';

import {
  Alert,
  Box,
  Button,
  Link,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useState, type FormEvent } from 'react';
import { useStorageState } from '../lib/storage/storage-context';
import { SYNC_GENERIC_ERROR } from '../lib/sync/messages';
import { useSync } from '../lib/sync/sync-context';
import type { GistSyncStatus } from '../lib/sync/sync-controller';

const TOKEN_HELP_URL =
  'https://github.com/settings/tokens/new?scopes=gist&description=twig.log%20backup';

const STATUS_LABELS: Readonly<Record<GistSyncStatus, string>> = {
  disconnected: 'Not connected',
  connecting: 'Connecting…',
  syncing: 'Syncing…',
  synced: 'Synced',
  offline: 'Offline',
  'needs-auth': 'Reconnect required',
  error: 'Sync error',
};

const CONNECTED_STATUSES: ReadonlySet<GistSyncStatus> = new Set([
  'syncing',
  'synced',
  'offline',
  'error',
]);

export function GistSyncSection() {
  const storage = useStorageState();
  const { state, connect, disconnect, retry } = useSync();
  const [token, setToken] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const showForm =
    state.status === 'disconnected' || state.status === 'needs-auth';
  const showStatus =
    state.status !== 'disconnected' && state.status !== 'needs-auth';
  const displayedError = formError ?? state.error;

  if (storage.status !== 'ready') {
    return null;
  }

  async function handleConnect(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = token.trim();
    if (!trimmed || submitting) {
      return;
    }
    setToken('');
    setFormError(null);
    setSubmitting(true);
    try {
      await connect(trimmed);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : SYNC_GENERIC_ERROR);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Stack spacing={2}>
      {displayedError ? <Alert severity="error">{displayedError}</Alert> : null}

      {showStatus ? (
        <Stack
          direction="row"
          spacing={1}
          sx={{ alignItems: 'center', justifyContent: 'space-between' }}
        >
          <Box>
            <Typography variant="body2" color="text.secondary">
              Status: {STATUS_LABELS[state.status]}
            </Typography>
            {state.hasPendingChanges ? (
              <Typography variant="body2" color="text.secondary">
                Changes pending
              </Typography>
            ) : null}
          </Box>
          <Stack direction="row" spacing={1}>
            {state.status === 'offline' || state.status === 'error' ? (
              <Button variant="outlined" size="small" onClick={retry}>
                Retry
              </Button>
            ) : null}
            {CONNECTED_STATUSES.has(state.status) ? (
              <Button variant="outlined" size="small" onClick={disconnect}>
                Disconnect
              </Button>
            ) : null}
          </Stack>
        </Stack>
      ) : null}

      {state.status === 'connecting' ? (
        <Typography variant="body2" color="text.secondary">
          Status: {STATUS_LABELS[state.status]}
        </Typography>
      ) : null}

      {showForm ? (
        <Box component="form" onSubmit={handleConnect}>
          <Stack spacing={1.5}>
            <TextField
              fullWidth
              size="small"
              type="password"
              label="GitHub token"
              value={token}
              autoComplete="off"
              slotProps={{ htmlInput: { spellCheck: false } }}
              onChange={(event) => setToken(event.target.value)}
              disabled={submitting}
            />
            <Stack direction="row" sx={{ justifyContent: 'flex-end' }}>
              <Button
                type="submit"
                variant="contained"
                size="small"
                disabled={submitting || token.trim().length === 0}
              >
                Connect
              </Button>
            </Stack>
          </Stack>
        </Box>
      ) : null}

      <Typography variant="body2" color="text.secondary">
        Snapshots are stored in an unlisted gist. Unlisted gists are not
        private: anyone with the link can read them.
      </Typography>
      <Typography variant="body2" color="text.secondary">
        Create a classic GitHub token with only the <code>gist</code> scope.{' '}
        <Link
          href={TOKEN_HELP_URL}
          target="_blank"
          rel="noreferrer"
          underline="hover"
        >
          Open GitHub token settings
        </Link>
      </Typography>
    </Stack>
  );
}
