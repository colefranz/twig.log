'use client';

import {
  CloudQueue as CloudQueueIcon,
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
import {
  CloudBackupStatusIcon,
  cloudStatusLabel,
} from '@/components/CloudBackupStatusIcon';
import { isSettingsError } from '@branz/local-first/settings';
import { useCloudBackup } from '@/lib/sync/sync-context';

interface CloudBackupSectionProps {
  readonly onRestored?: () => void;
  readonly showHeader?: boolean;
}

export function CloudBackupSection({
  onRestored,
  showHeader = true,
}: CloudBackupSectionProps) {
  const {
    status,
    hasLocalChanges,
    lastSyncedAt,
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
        isSettingsError(actionError)
          ? 'Cloud backup settings could not be saved in this browser.'
          : actionError instanceof Error
            ? actionError.message
            : 'Cloud backup failed.',
      );
    } finally {
      setBusy(false);
    }
  };

  const isConnected = status !== 'disconnected';
  const needsCredential = !hasCredential;
  const label = cloudStatusLabel(status, hasLocalChanges);
  const lastSyncedLabel = lastSyncedAt
    ? `Last synced ${new Date(lastSyncedAt).toLocaleString()}`
    : 'No cloud backup yet';

  return (
    <>
      <Stack spacing={2}>
        {showHeader && (
          <div>
            <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
              {name}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {summary}
            </Typography>
          </div>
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
              <Box sx={{ display: 'flex' }}>
                <CloudBackupStatusIcon
                  status={status}
                  hasLocalChanges={hasLocalChanges}
                />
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
              <Link href={credential.helpUrl} target="_blank" rel="noreferrer">
                {credential.helpLabel}
              </Link>
            </Typography>
            <Stack direction="row" sx={{ justifyContent: 'flex-end' }}>
              <Button
                variant="contained"
                size="small"
                startIcon={<CloudQueueIcon />}
                disabled={busy}
                onClick={() =>
                  void run(async () => {
                    await connect(secret);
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
