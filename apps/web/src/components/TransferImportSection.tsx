'use client';

import { ContentPaste as ContentPasteIcon } from '@mui/icons-material';
import { Alert, Button, Stack, Typography } from '@mui/material';
import { useState } from 'react';
import { RestoreSnapshotDialog } from '@/components/RestoreSnapshotDialog';
import {
  createClipboardTransport,
  INVALID_TRANSFER_MESSAGE,
} from '@/core/transports';
import { useSnapshotRestore } from '@/hooks/useSnapshotRestore';

interface TransferImportSectionProps {
  readonly onRestored?: () => void;
}

export function TransferImportSection({
  onRestored,
}: TransferImportSectionProps) {
  const restore = useSnapshotRestore({
    notice: 'Transfer restored.',
    onRestored,
  });
  const [isReading, setIsReading] = useState(false);

  const handleRestoreFromClipboard = async () => {
    restore.setError(null);
    restore.setNotice(null);
    setIsReading(true);
    try {
      const raw = await createClipboardTransport().readRaw();
      await restore.stage(raw, INVALID_TRANSFER_MESSAGE);
    } catch (readError) {
      restore.setError(
        readError instanceof Error
          ? readError.message
          : INVALID_TRANSFER_MESSAGE,
      );
    } finally {
      setIsReading(false);
    }
  };

  return (
    <>
      <Stack spacing={2}>
        <div>
          <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
            Transfer code
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Moved to a new device or browser? Copy the code on the other device,
            then restore it here to bring your data.
          </Typography>
        </div>

        {restore.error && <Alert severity="error">{restore.error}</Alert>}
        {restore.notice && <Alert severity="success">{restore.notice}</Alert>}

        <Stack direction="row" sx={{ justifyContent: 'flex-end' }}>
          <Button
            variant="contained"
            size="small"
            startIcon={<ContentPasteIcon />}
            disabled={isReading || restore.isApplying}
            onClick={() => void handleRestoreFromClipboard()}
          >
            {isReading ? 'Reading…' : 'Restore from clipboard'}
          </Button>
        </Stack>
      </Stack>

      <RestoreSnapshotDialog
        open={Boolean(restore.staged)}
        title="Restore transfer?"
        subject="transfer"
        replaceVerb="Restoring"
        pendingLabel="Restoring…"
        staged={restore.staged}
        isApplying={restore.isApplying}
        onCancel={restore.cancel}
        onConfirm={restore.apply}
      />
    </>
  );
}
