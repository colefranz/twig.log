'use client';

import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
} from '@mui/material';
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
    <Dialog
      open={open}
      onClose={() => {
        if (!isApplying) {
          onCancel();
        }
      }}
      maxWidth="xs"
      fullWidth
    >
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        <DialogContentText>
          This {subject} contains {counts?.people ?? 0} people,{' '}
          {counts?.logEntries ?? 0} log entries, and {counts?.catalogItems ?? 0}{' '}
          catalog items.
          {staged?.hasKey && <> It also includes your Gemini API key.</>}{' '}
          {replaceVerb} replaces everything currently stored in this browser.
        </DialogContentText>
      </DialogContent>
      <DialogActions>
        <Button onClick={onCancel} disabled={isApplying}>
          Cancel
        </Button>
        <Button
          color="error"
          variant="contained"
          disabled={isApplying}
          onClick={onConfirm}
        >
          {isApplying ? pendingLabel : 'Replace data'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
