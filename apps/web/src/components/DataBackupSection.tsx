'use client';

import {
  Download as DownloadIcon,
  Upload as UploadIcon,
} from '@mui/icons-material';
import { Alert, Button, Stack, Typography } from '@mui/material';
import { useRef, useState, type ChangeEvent } from 'react';
import {
  createFileSnapshotReader,
  createFileSnapshotWriter,
  INVALID_BACKUP_FILE_MESSAGE,
} from '@/core/transports';
import { RestoreSnapshotDialog } from '@/components/RestoreSnapshotDialog';
import { useSnapshotRestore } from '@/hooks/useSnapshotRestore';
import { useSnapshot } from '@/lib/storage/storage-context';

interface DataBackupSectionProps {
  readonly onRestored?: () => void;
  readonly showExport?: boolean;
  readonly showHeader?: boolean;
}

export function DataBackupSection({
  onRestored,
  showExport = true,
  showHeader = true,
}: DataBackupSectionProps) {
  const snapshot = useSnapshot();
  const restore = useSnapshotRestore({
    notice: 'Backup restored.',
    onRestored,
  });
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const error = exportError ?? restore.error;
  const notice = exportNotice ?? restore.notice;

  const clearMessages = () => {
    setExportError(null);
    setExportNotice(null);
    restore.setError(null);
    restore.setNotice(null);
  };

  const handleExport = async () => {
    clearMessages();
    setIsExporting(true);
    try {
      const exported = await snapshot.exportLocal();
      const filename = `twiglog-${new Date().toISOString().slice(0, 10)}.json`;
      await createFileSnapshotWriter(filename).writeRaw(exported);
      setExportNotice('Backup exported.');
    } catch (exportFailure) {
      setExportError(
        exportFailure instanceof Error
          ? exportFailure.message
          : 'Export failed.',
      );
    } finally {
      setIsExporting(false);
    }
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    clearMessages();
    try {
      const raw = await createFileSnapshotReader(file).readRaw();
      await restore.stage(raw, INVALID_BACKUP_FILE_MESSAGE);
    } catch (readError) {
      restore.setError(
        readError instanceof Error
          ? readError.message
          : INVALID_BACKUP_FILE_MESSAGE,
      );
    }
  };

  return (
    <>
      <Stack spacing={2}>
        {showHeader && (
          <div>
            <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
              Portable file
            </Typography>
            <Typography variant="body2" color="text.secondary">
              A JSON file you own, independent of any account or service.
            </Typography>
          </div>
        )}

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
              clearMessages();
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

      <RestoreSnapshotDialog
        open={Boolean(restore.staged)}
        title="Replace local data?"
        subject="backup"
        replaceVerb="Importing"
        pendingLabel="Importing..."
        staged={restore.staged}
        isApplying={restore.isApplying}
        onCancel={restore.cancel}
        onConfirm={restore.apply}
      />
    </>
  );
}
