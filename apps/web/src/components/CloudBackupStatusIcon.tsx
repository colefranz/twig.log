'use client';

import {
  CloudDone as CloudDoneIcon,
  CloudOff as CloudOffIcon,
  CloudQueue as CloudQueueIcon,
  CloudSync as CloudSyncIcon,
} from '@mui/icons-material';
import type { SyncStatus } from '@/core/sync/sync-engine';

export type CloudStatusTone =
  'success' | 'info' | 'warning' | 'error' | 'disabled';

const LABELS: Record<SyncStatus, string> = {
  disconnected: 'Not set up',
  idle: 'Synced',
  syncing: 'Syncing…',
  offline: 'Offline — changes queued',
  error: 'Sync failed',
};

const TONE_COLORS: Record<CloudStatusTone, string> = {
  success: 'success.main',
  info: 'info.main',
  warning: 'warning.main',
  error: 'error.main',
  disabled: 'text.disabled',
};

export function cloudStatusLabel(
  status: SyncStatus,
  hasLocalChanges: boolean,
): string {
  return status === 'idle' && hasLocalChanges
    ? 'Unsynced changes'
    : LABELS[status];
}

export function cloudStatusTone(
  status: SyncStatus,
  hasLocalChanges: boolean,
): CloudStatusTone {
  if (status === 'idle') {
    return hasLocalChanges ? 'warning' : 'success';
  }
  switch (status) {
    case 'syncing':
      return 'info';
    case 'error':
      return 'error';
    case 'disconnected':
      return 'disabled';
    default:
      return 'warning';
  }
}

export function CloudBackupStatusIcon({
  status,
  hasLocalChanges,
}: {
  status: SyncStatus;
  hasLocalChanges: boolean;
}) {
  const label = cloudStatusLabel(status, hasLocalChanges);
  const sx = { color: TONE_COLORS[cloudStatusTone(status, hasLocalChanges)] };

  if (status === 'idle') {
    return hasLocalChanges ? (
      <CloudQueueIcon fontSize="small" titleAccess={label} sx={sx} />
    ) : (
      <CloudDoneIcon fontSize="small" titleAccess={label} sx={sx} />
    );
  }

  if (status === 'offline') {
    return <CloudQueueIcon fontSize="small" titleAccess={label} sx={sx} />;
  }

  if (status === 'syncing') {
    return <CloudSyncIcon fontSize="small" titleAccess={label} sx={sx} />;
  }

  return <CloudOffIcon fontSize="small" titleAccess={label} sx={sx} />;
}
