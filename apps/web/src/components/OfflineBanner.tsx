'use client';

import { Alert } from '@mui/material';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';

export function OfflineBanner() {
  const isOnline = useOnlineStatus();

  if (isOnline) {
    return null;
  }

  return (
    <Alert severity="warning" square sx={{ borderRadius: 0 }}>
      Offline — new AI entries will be queued and logged when you reconnect.
    </Alert>
  );
}
