'use client';

import { ContentPaste as ContentPasteIcon } from '@mui/icons-material';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Stack,
  Typography,
} from '@mui/material';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import type { StorageSnapshot } from '@branz/contracts';
import { refreshGeminiApiKey } from '@/lib/ai/api-key';
import { decodeSnapshotTransfer } from '@/lib/storage/snapshot-transfer';
import { useStorageAdapter } from '@/lib/storage/storage-context';
import { normalizeSnapshot } from '@/lib/sync/snapshot-merge';

interface TransferImportSectionProps {
  readonly onRestored?: () => void;
}

function invalidCodeMessage(decodeError: unknown): string {
  return decodeError instanceof Error
    ? decodeError.message
    : 'This is not a valid twig.log transfer code.';
}

export function TransferImportSection({
  onRestored,
}: TransferImportSectionProps) {
  const storage = useStorageAdapter();
  const queryClient = useQueryClient();
  const [pendingImport, setPendingImport] = useState<StorageSnapshot | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isReading, setIsReading] = useState(false);

  const importMutation = useMutation({
    mutationFn: (snapshot: StorageSnapshot) => storage.importSnapshot(snapshot),
    onSuccess: () => {
      setPendingImport(null);
      setError(null);
      setNotice('Transfer restored.');
      void refreshGeminiApiKey(storage);
      void queryClient.invalidateQueries();
      onRestored?.();
    },
    onError: (importError) => {
      setError(
        importError instanceof Error ? importError.message : 'Import failed.',
      );
    },
  });

  const handleRestoreFromClipboard = async () => {
    setError(null);
    setNotice(null);
    setIsReading(true);
    try {
      let source = '';
      try {
        source = await navigator.clipboard.readText();
      } catch {
        setError(
          'Couldn’t read the clipboard. Allow clipboard access for this site, copy the transfer code on the other device, then try again.',
        );
        return;
      }
      if (!source.trim()) {
        setError(
          'Your clipboard is empty. Copy the transfer code on the other device, then try again.',
        );
        return;
      }
      try {
        const snapshot = await decodeSnapshotTransfer(source);
        setPendingImport(normalizeSnapshot(snapshot));
      } catch (decodeError) {
        setError(invalidCodeMessage(decodeError));
      }
    } finally {
      setIsReading(false);
    }
  };

  const handleCancel = () => {
    setPendingImport(null);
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
      <Stack spacing={2}>
        <div>
          <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
            Transfer code
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Moved to a new device or browser? Copy the code on the other device,
            then restore it here to bring your profiles, targets, catalog, and
            meal logs across.
          </Typography>
        </div>

        {error && <Alert severity="error">{error}</Alert>}
        {notice && <Alert severity="success">{notice}</Alert>}

        <Stack direction="row" sx={{ justifyContent: 'flex-end' }}>
          <Button
            variant="contained"
            size="small"
            startIcon={<ContentPasteIcon />}
            disabled={isReading || importMutation.isPending}
            onClick={() => void handleRestoreFromClipboard()}
          >
            {isReading ? 'Reading…' : 'Restore from clipboard'}
          </Button>
        </Stack>
      </Stack>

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
        <DialogTitle>Restore transfer?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            This transfer contains {pendingCounts?.people ?? 0} people,{' '}
            {pendingCounts?.logEntries ?? 0} log entries, and{' '}
            {pendingCounts?.catalogItems ?? 0} catalog items.
            {pendingImport?.geminiApiKey && (
              <> It also includes your Gemini API key.</>
            )}{' '}
            Restoring replaces everything currently stored in this browser.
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
