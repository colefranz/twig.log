'use client';

import { SettingsBackupRestore as SettingsBackupRestoreIcon } from '@mui/icons-material';
import {
  Alert,
  Button,
  Card,
  CardContent,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import type { StorageSnapshot } from '@branz/contracts';
import { usePlatform } from '@/hooks/usePlatform';
import { useIsStandalone } from '@/lib/pwa/standalone';
import {
  decodeSnapshotTransfer,
  extractSnapshotTransfer,
} from '@/lib/storage/snapshot-transfer';
import { useStorageAdapter } from '@/lib/storage/storage-context';
import { normalizeSnapshot } from '@/lib/sync/snapshot-merge';

interface RestoreBrowserSessionSectionProps {
  readonly onRestored?: () => void;
}

function clearTransferHash(): void {
  window.history.replaceState(
    null,
    '',
    `${window.location.pathname}${window.location.search}`,
  );
}

export function RestoreBrowserSessionSection({
  onRestored,
}: RestoreBrowserSessionSectionProps) {
  const storage = useStorageAdapter();
  const queryClient = useQueryClient();
  const platform = usePlatform();
  const isStandalone = useIsStandalone();
  const [hasTransferHash, setHasTransferHash] = useState(false);
  const isActive = (platform === 'ios' && isStandalone) || hasTransferHash;
  const [pasted, setPasted] = useState('');
  const [pendingImport, setPendingImport] = useState<StorageSnapshot | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isReading, setIsReading] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const checkTransferHash = () => {
      const payload = extractSnapshotTransfer(window.location.hash);
      if (!payload) return;

      setHasTransferHash(true);
      decodeSnapshotTransfer(payload)
        .then((snapshot) => {
          if (!cancelled) {
            setPendingImport(normalizeSnapshot(snapshot));
          }
        })
        .catch((decodeError: unknown) => {
          if (!cancelled) {
            setError(
              decodeError instanceof Error
                ? decodeError.message
                : 'This is not a valid twig.log transfer code.',
            );
            clearTransferHash();
          }
        });
    };

    checkTransferHash();
    window.addEventListener('hashchange', checkTransferHash);

    return () => {
      cancelled = true;
      window.removeEventListener('hashchange', checkTransferHash);
    };
  }, []);

  const importMutation = useMutation({
    mutationFn: (snapshot: StorageSnapshot) => storage.importSnapshot(snapshot),
    onSuccess: () => {
      setPendingImport(null);
      setPasted('');
      setError(null);
      setNotice('Browser session restored.');
      clearTransferHash();
      void queryClient.invalidateQueries();
      onRestored?.();
    },
    onError: (importError) => {
      setError(
        importError instanceof Error ? importError.message : 'Import failed.',
      );
    },
  });

  if (!isActive) {
    return null;
  }

  const handleRestore = async () => {
    setError(null);
    setNotice(null);
    setIsReading(true);
    try {
      let source = pasted.trim();
      if (!source) {
        try {
          source = await navigator.clipboard.readText();
        } catch {
          setError(
            'Couldn’t read the clipboard. Paste the transfer code or link below, then try again.',
          );
          return;
        }
      }
      if (!source.trim()) {
        setError(
          'No transfer code found. Copy it in Safari first, or paste it below.',
        );
        return;
      }
      const snapshot = await decodeSnapshotTransfer(source);
      setPendingImport(normalizeSnapshot(snapshot));
    } catch (decodeError) {
      setError(
        decodeError instanceof Error
          ? decodeError.message
          : 'This is not a valid twig.log transfer code.',
      );
    } finally {
      setIsReading(false);
    }
  };

  const handleCancel = () => {
    setPendingImport(null);
    clearTransferHash();
  };

  const pendingCounts = pendingImport
    ? {
        people: pendingImport.people.length,
        logEntries: pendingImport.logEntries.length,
        catalogItems: pendingImport.catalogItems.length,
      }
    : null;

  return (
    <>
      <Card variant="outlined">
        <CardContent>
          <Stack spacing={2}>
            <div>
              <Typography variant="h6">From Safari on this device</Typography>
              <Typography variant="body2" color="text.secondary">
                Moved from Safari? Copy your transfer code or link there, then
                restore it here to bring your profiles, targets, catalog, and
                meal logs into the Home Screen app.
              </Typography>
            </div>

            {error && <Alert severity="error">{error}</Alert>}
            {notice && <Alert severity="success">{notice}</Alert>}

            <TextField
              label="Transfer code or link"
              value={pasted}
              multiline
              rows={2}
              fullWidth
              placeholder="Paste the code or link you copied in Safari. Leave empty to read it from your clipboard."
              onChange={(event) => setPasted(event.target.value)}
            />

            <Stack direction="row" sx={{ justifyContent: 'flex-end' }}>
              <Button
                variant="contained"
                size="small"
                startIcon={<SettingsBackupRestoreIcon />}
                disabled={isReading || importMutation.isPending}
                onClick={() => void handleRestore()}
              >
                {isReading ? 'Reading…' : 'Restore browser session'}
              </Button>
            </Stack>
          </Stack>
        </CardContent>
      </Card>

      <Dialog
        open={Boolean(pendingImport)}
        onClose={() => {
          if (!importMutation.isPending) {
            handleCancel();
          }
        }}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>Restore browser session?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            This transfer contains {pendingCounts?.people ?? 0} people,{' '}
            {pendingCounts?.logEntries ?? 0} log entries, and{' '}
            {pendingCounts?.catalogItems ?? 0} catalog items. Restoring replaces
            everything currently stored in this app.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCancel} disabled={importMutation.isPending}>
            Cancel
          </Button>
          <Button
            color="error"
            variant="contained"
            disabled={importMutation.isPending}
            onClick={() =>
              pendingImport && importMutation.mutate(pendingImport)
            }
          >
            {importMutation.isPending ? 'Restoring…' : 'Replace data'}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
