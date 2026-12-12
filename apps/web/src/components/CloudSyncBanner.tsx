'use client';

import { Alert } from '@mui/material';
import { useCloudBackup } from '@/lib/sync/sync-context';

export function CloudSyncBanner() {
  const { status } = useCloudBackup();

  if (status === 'syncing') {
    return (
      <Alert severity="info" square sx={{ borderRadius: 0 }}>
        Syncing backup…
      </Alert>
    );
  }

  if (status === 'error') {
    return (
      <Alert severity="warning" square sx={{ borderRadius: 0 }}>
        Backup sync failed. Your changes are still saved on this device.
      </Alert>
    );
  }

  return null;
}
