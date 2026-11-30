'use client';

import {
  CloudDone as CloudDoneIcon,
  CloudOff as CloudOffIcon,
  CloudQueue as CloudQueueIcon,
  CloudSync as CloudSyncIcon,
  Sync as SyncIcon,
} from '@mui/icons-material';
import {
  Alert,
  Button,
  Card,
  CardContent,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Stack,
  Typography,
} from '@mui/material';
import { useState } from 'react';
import { useDriveSync } from '@/lib/sync/sync-context';
import type { SyncStatus } from '@/lib/sync/sync-engine';

const STATUS_LABELS: Record<SyncStatus, string> = {
  disconnected: 'Not set up',
  idle: 'Synced',
  syncing: 'Syncing…',
  offline: 'Offline — changes queued',
  conflict: 'Conflict',
  reconnect: 'Reconnect required',
  error: 'Sync failed',
};

function statusColor(
  status: SyncStatus,
): 'default' | 'success' | 'info' | 'warning' | 'error' {
  switch (status) {
    case 'idle':
      return 'success';
    case 'syncing':
      return 'info';
    case 'error':
      return 'error';
    default:
      return 'warning';
  }
}

function StatusIcon({ status }: { status: SyncStatus }) {
  switch (status) {
    case 'idle':
      return <CloudDoneIcon />;
    case 'syncing':
      return <CloudSyncIcon />;
    case 'offline':
      return <CloudQueueIcon />;
    default:
      return <CloudOffIcon />;
  }
}

export function CloudBackupCard() {
  const {
    status,
    hasLocalChanges,
    lastSyncedAt,
    configured,
    connect,
    disconnect,
    syncNow,
    resolveConflict,
  } = useDriveSync();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmDisconnectOpen, setConfirmDisconnectOpen] = useState(false);

  const run = async (action: () => Promise<void>) => {
    setError(null);
    setBusy(true);
    try {
      await action();
    } catch (actionError) {
      setError(
        actionError instanceof Error
          ? actionError.message
          : 'Cloud backup failed.',
      );
    } finally {
      setBusy(false);
    }
  };

  const isConnected = status !== 'disconnected';
  const label =
    status === 'idle' && hasLocalChanges
      ? 'Waiting to sync'
      : STATUS_LABELS[status];
  const lastSyncedLabel = lastSyncedAt
    ? `Last synced ${new Date(lastSyncedAt).toLocaleString()}`
    : 'No cloud backup yet';

  return (
    <Card variant="outlined">
      <CardContent>
        <Stack spacing={2}>
          <div>
            <Typography variant="h6">Cloud Backup</Typography>
            <Typography variant="body2" color="text.secondary">
              Keep a copy of this device in your Google Drive app data folder.
              Local data stays in this browser.
            </Typography>
          </div>

          {!configured && (
            <Alert severity="info">
              Cloud backup is not configured for this deployment.
            </Alert>
          )}

          {error && <Alert severity="error">{error}</Alert>}

          {isConnected ? (
            <>
              <Stack
                direction="row"
                spacing={1}
                sx={{ alignItems: 'center', flexWrap: 'wrap' }}
              >
                <Chip
                  size="small"
                  color={statusColor(status)}
                  icon={<StatusIcon status={status} />}
                  label={label}
                />
                <Typography variant="body2" color="text.secondary">
                  {lastSyncedLabel}
                </Typography>
              </Stack>

              {status === 'reconnect' && (
                <Alert
                  severity="warning"
                  action={
                    <Button
                      color="inherit"
                      size="small"
                      disabled={busy}
                      onClick={() => void run(connect)}
                    >
                      Reconnect
                    </Button>
                  }
                >
                  Google Drive needs you to sign in again.
                </Alert>
              )}

              {status === 'conflict' && (
                <Alert severity="warning">
                  This device and Google Drive both changed since the last sync.
                  Keep Local overwrites the cloud copy; Restore Cloud overwrites
                  this device.
                </Alert>
              )}

              {status === 'conflict' && (
                <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap' }}>
                  <Button
                    variant="contained"
                    size="small"
                    disabled={busy}
                    onClick={() => void run(() => resolveConflict('local'))}
                  >
                    Keep Local
                  </Button>
                  <Button
                    variant="outlined"
                    size="small"
                    disabled={busy}
                    onClick={() => void run(() => resolveConflict('remote'))}
                  >
                    Restore Cloud
                  </Button>
                </Stack>
              )}

              <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap' }}>
                <Button
                  variant="outlined"
                  size="small"
                  startIcon={<SyncIcon />}
                  disabled={
                    busy || status === 'syncing' || status === 'conflict'
                  }
                  onClick={() => void run(syncNow)}
                >
                  Sync now
                </Button>
                <Button
                  color="error"
                  variant="outlined"
                  size="small"
                  disabled={busy}
                  onClick={() => setConfirmDisconnectOpen(true)}
                >
                  Disconnect
                </Button>
              </Stack>
            </>
          ) : (
            <Stack direction="row" sx={{ justifyContent: 'flex-end' }}>
              <Button
                variant="contained"
                size="small"
                startIcon={<CloudQueueIcon />}
                disabled={!configured || busy}
                onClick={() => void run(connect)}
              >
                {busy ? 'Connecting…' : 'Setup automation'}
              </Button>
            </Stack>
          )}
        </Stack>
      </CardContent>

      <Dialog
        open={confirmDisconnectOpen}
        onClose={() => {
          if (!busy) setConfirmDisconnectOpen(false);
        }}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>Disconnect Google Drive?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Cloud backup stops and this browser forgets the connection. Data on
            this device and the existing Drive copy are both kept.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button
            disabled={busy}
            onClick={() => setConfirmDisconnectOpen(false)}
          >
            Cancel
          </Button>
          <Button
            color="error"
            variant="contained"
            disabled={busy}
            onClick={() => {
              setConfirmDisconnectOpen(false);
              void run(disconnect);
            }}
          >
            Disconnect
          </Button>
        </DialogActions>
      </Dialog>
    </Card>
  );
}
