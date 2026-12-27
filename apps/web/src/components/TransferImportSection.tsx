'use client';

import { ContentPaste as ContentPasteIcon } from '@mui/icons-material';
import { Alert, Button, Stack } from '@mui/material';
import { RestoreSnapshotDialog } from '@/components/RestoreSnapshotDialog';
import { SectionHeader } from '@/components/SectionCard';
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

  const handleRestoreFromClipboard = async () => {
    await restore.runStage(() => createClipboardTransport().readRaw(), {
      fallback: INVALID_TRANSFER_MESSAGE,
    });
  };

  return (
    <>
      <Stack spacing={2}>
        <SectionHeader
          title="Transfer code"
          subtitle="Moved to a new device or browser? Copy the code on the other device, then restore it here to bring your data."
        />

        {restore.error && <Alert severity="error">{restore.error}</Alert>}
        {restore.notice && <Alert severity="success">{restore.notice}</Alert>}

        <Stack direction="row" sx={{ justifyContent: 'flex-end' }}>
          <Button
            variant="contained"
            size="small"
            startIcon={<ContentPasteIcon />}
            disabled={restore.busy !== 'idle'}
            onClick={() => void handleRestoreFromClipboard()}
          >
            {restore.isStaging ? 'Reading…' : 'Restore from clipboard'}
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
        onConfirm={() => {
          void restore.apply();
        }}
      />
    </>
  );
}
