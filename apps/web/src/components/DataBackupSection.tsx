'use client';

import {
  Download as DownloadIcon,
  Upload as UploadIcon,
} from '@mui/icons-material';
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
import { useRef, useState, type ChangeEvent } from 'react';
import { storageSnapshotSchema, type StorageSnapshot } from '@branz/contracts';
import { useStorageAdapter } from '@/lib/storage/storage-context';
import { normalizeSnapshot } from '@/lib/sync/snapshot-merge';

interface DataBackupSectionProps {
  readonly onRestored?: () => void;
  readonly showExport?: boolean;
}

export function DataBackupSection({
  onRestored,
  showExport = true,
}: DataBackupSectionProps) {
  const storage = useStorageAdapter();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pendingImport, setPendingImport] = useState<StorageSnapshot | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  const importMutation = useMutation({
    mutationFn: (snapshot: StorageSnapshot) => storage.importSnapshot(snapshot),
    onSuccess: () => {
      setPendingImport(null);
      setError(null);
      setNotice('Backup restored.');
      void queryClient.invalidateQueries();
      onRestored?.();
    },
    onError: (importError) => {
      setPendingImport(null);
      setError(
        importError instanceof Error ? importError.message : 'Import failed.',
      );
    },
  });

  const handleExport = async () => {
    setError(null);
    setNotice(null);
    setIsExporting(true);
    try {
      const snapshot = await storage.exportSnapshot();
      const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `twiglog-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setNotice('Backup exported.');
    } catch (exportError) {
      setError(
        exportError instanceof Error ? exportError.message : 'Export failed.',
      );
    } finally {
      setIsExporting(false);
    }
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setError(null);
    setNotice(null);
    try {
      const parsed: unknown = JSON.parse(await file.text());
      const result = storageSnapshotSchema.safeParse(parsed);
      if (!result.success) {
        setError('This file is not a valid twig.log backup.');
        return;
      }
      setPendingImport(normalizeSnapshot(result.data));
    } catch {
      setError('This file is not valid JSON.');
    }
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
            Portable file
          </Typography>
          <Typography variant="body2" color="text.secondary">
            A copy you own. Works without Google and survives losing access to
            your account.
          </Typography>
        </div>

        {error && <Alert severity="error">{error}</Alert>}
        {notice && <Alert severity="success">{notice}</Alert>}

        <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap' }}>
          {showExport && (
            <Button
              variant="outlined"
              startIcon={<DownloadIcon />}
              disabled={isExporting}
              onClick={() => void handleExport()}
            >
              {isExporting ? 'Exporting...' : 'Export Data'}
            </Button>
          )}
          <Button
            variant="outlined"
            startIcon={<UploadIcon />}
            onClick={() => {
              setError(null);
              setNotice(null);
              fileInputRef.current?.click();
            }}
          >
            Import Data
          </Button>
        </Stack>

        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(event) => void handleFileChange(event)}
        />
      </Stack>

      <Dialog
        open={Boolean(pendingImport)}
        onClose={() => {
          if (!importMutation.isPending) {
            setPendingImport(null);
          }
        }}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>Replace local data?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            This backup contains {pendingCounts?.people ?? 0} people,{' '}
            {pendingCounts?.logEntries ?? 0} log entries, and{' '}
            {pendingCounts?.catalogItems ?? 0} catalog items. Importing replaces
            everything currently stored in this browser.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button
            onClick={() => setPendingImport(null)}
            disabled={importMutation.isPending}
          >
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
            {importMutation.isPending ? 'Importing...' : 'Replace data'}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
