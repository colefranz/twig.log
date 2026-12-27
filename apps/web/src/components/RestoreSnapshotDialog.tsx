'use client';

import { DialogContentText } from '@mui/material';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import type { StagedSnapshot } from '@/core/snapshot';

export interface RestoreSnapshotDialogProps {
  readonly open: boolean;
  readonly title: string;
  readonly subject: 'backup' | 'transfer';
  readonly replaceVerb: 'Importing' | 'Restoring';
  readonly pendingLabel: string;
  readonly staged: StagedSnapshot | null;
  readonly isApplying: boolean;
  readonly onCancel: () => void;
  readonly onConfirm: () => void;
}

export function RestoreSnapshotDialog({
  open,
  title,
  subject,
  replaceVerb,
  pendingLabel,
  staged,
  isApplying,
  onCancel,
  onConfirm,
}: RestoreSnapshotDialogProps) {
  const counts = staged?.counts;

  return (
    <ConfirmDialog
      open={open}
      title={title}
      confirmLabel="Replace data"
      confirmColor="error"
      pendingLabel={pendingLabel}
      pending={isApplying}
      onCancel={onCancel}
      onConfirm={onConfirm}
    >
      <DialogContentText>
        This {subject} contains {counts?.people ?? 0} people,{' '}
        {counts?.logEntries ?? 0} log entries, and {counts?.catalogItems ?? 0}{' '}
        catalog items.
        {staged?.hasKey && <> It also includes your Gemini API key.</>}{' '}
        {replaceVerb} replaces everything currently stored in this browser.
      </DialogContentText>
    </ConfirmDialog>
  );
}
