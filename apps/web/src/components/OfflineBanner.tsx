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
      Offline — catalog and manual logging still work. AI actions are paused.
    </Alert>
  );
}
