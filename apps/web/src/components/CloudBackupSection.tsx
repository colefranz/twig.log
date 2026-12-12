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
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Link,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useState } from 'react';
import { useCloudBackup } from '@/lib/sync/sync-context';
import type { SyncStatus } from '@/lib/sync/sync-engine';

const STATUS_LABELS: Record<SyncStatus, string> = {
  disconnected: 'Not set up',
  idle: 'Synced',
  syncing: 'Syncing…',
  offline: 'Offline — changes queued',
  error: 'Sync failed',
};

type StatusTone = 'success' | 'info' | 'warning' | 'error';

function statusTone(status: SyncStatus, hasLocalChanges: boolean): StatusTone {
  if (status === 'idle') {
    return hasLocalChanges ? 'warning' : 'success';
  }
  switch (status) {
    case 'syncing':
      return 'info';
    case 'error':
      return 'error';
    default:
      return 'warning';
  }
}

function StatusIcon({
  status,
  hasLocalChanges,
}: {
  status: SyncStatus;
  hasLocalChanges: boolean;
}) {
  if (status === 'idle' && hasLocalChanges) {
    return <CloudQueueIcon fontSize="small" />;
  }
  switch (status) {
    case 'idle':
      return <CloudDoneIcon fontSize="small" />;
    case 'syncing':
      return <CloudSyncIcon fontSize="small" />;
    case 'offline':
      return <CloudQueueIcon fontSize="small" />;
    default:
      return <CloudOffIcon fontSize="small" />;
  }
}

interface CloudBackupSectionProps {
  readonly onRestored?: () => void;
}

export function CloudBackupSection({ onRestored }: CloudBackupSectionProps) {
  const {
    status,
    hasLocalChanges,
    lastSyncedAt,
    configured,
    name,
    summary,
    credential,
    hasCredential,
    connect,
    disconnect,
    syncNow,
  } = useCloudBackup();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [secret, setSecret] = useState('');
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
  const needsCredential = credential.kind === 'secret' && !hasCredential;
  const label =
    status === 'idle' && hasLocalChanges
      ? 'Unsynced changes'
      : STATUS_LABELS[status];
  const lastSyncedLabel = lastSyncedAt
    ? `Last synced ${new Date(lastSyncedAt).toLocaleString()}`
    : 'No cloud backup yet';
  const tone = statusTone(status, hasLocalChanges);

  return (
    <>
      <Stack spacing={2}>
        <div>
          <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
            {name}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {summary}
          </Typography>
        </div>

        {!configured && (
          <Alert severity="info">
            Cloud backup is not configured for this deployment.
          </Alert>
        )}

        {error && <Alert severity="error">{error}</Alert>}

        {isConnected && !needsCredential ? (
          <>
            <Stack
              direction="row"
              spacing={1.5}
              sx={{
                alignItems: 'center',
                px: 1.5,
                py: 1.25,
                borderRadius: 1,
                borderWidth: 1,
                borderColor: 'action.hover',
              }}
            >
              <Box sx={{ display: 'flex', color: `${tone}.main` }}>
                <StatusIcon status={status} hasLocalChanges={hasLocalChanges} />
              </Box>
              <Stack sx={{ minWidth: 0 }}>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {label}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {lastSyncedLabel}
                </Typography>
              </Stack>
            </Stack>

            <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap' }}>
              <Button
                variant="outlined"
                size="small"
                startIcon={<SyncIcon />}
                disabled={busy || status === 'syncing'}
                onClick={() =>
                  void run(async () => {
                    await syncNow();
                    onRestored?.();
                  })
                }
              >
                Sync now
              </Button>
              <Button
                color="warning"
                size="small"
                disabled={busy}
                onClick={() => setConfirmDisconnectOpen(true)}
              >
                Disconnect
              </Button>
            </Stack>
          </>
        ) : (
          <Stack spacing={1.5}>
            {credential.kind === 'secret' && (
              <>
                <TextField
                  type="password"
                  size="small"
                  fullWidth
                  label={credential.label}
                  value={secret}
                  autoComplete="off"
                  disabled={busy}
                  onChange={(event) => setSecret(event.target.value)}
                />
                <Typography variant="caption" color="text.secondary">
                  {credential.hint}{' '}
                  <Link
                    href={credential.helpUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {credential.helpLabel}
                  </Link>
                </Typography>
              </>
            )}
            <Stack direction="row" sx={{ justifyContent: 'flex-end' }}>
              <Button
                variant="contained"
                size="small"
                startIcon={<CloudQueueIcon />}
                disabled={!configured || busy}
                onClick={() =>
                  void run(async () => {
                    await connect(
                      credential.kind === 'secret' ? secret : undefined,
                    );
                    setSecret('');
                    onRestored?.();
                  })
                }
              >
                {busy
                  ? 'Connecting…'
                  : isConnected
                    ? 'Reconnect'
                    : `Connect ${name}`}
              </Button>
            </Stack>
          </Stack>
        )}
      </Stack>

      <Dialog
        open={confirmDisconnectOpen}
        onClose={() => {
          if (!busy) setConfirmDisconnectOpen(false);
        }}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>Disconnect {name}?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Cloud backup stops and this browser forgets the connection. Data on
            this device and the existing {name} copy are both kept.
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
    </>
  );
}
