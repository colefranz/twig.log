'use client';

import { CloudUploadOutlined as QueueIcon } from '@mui/icons-material';
import { Alert, ButtonBase } from '@mui/material';
import { useState } from 'react';
import { QueueSheet } from '@/components/QueueSheet';
import { useOfflineQueue } from '@/lib/queue/offline-queue-context';

export function QueueBanner() {
  const { items } = useOfflineQueue();
  const [open, setOpen] = useState(false);

  return (
    <>
      {items.length > 0 && (
        <ButtonBase
          aria-label={`${items.length} queued — view queue`}
          onClick={() => setOpen(true)}
          sx={{
            display: 'block',
            width: '100%',
            textAlign: 'left',
            borderRadius: 2,
          }}
        >
          <Alert
            severity="warning"
            icon={<QueueIcon fontSize="small" />}
            sx={{ width: '100%', pointerEvents: 'none' }}
          >
            {items.length} queued — tap to view and retry.
          </Alert>
        </ButtonBase>
      )}
      <QueueSheet open={open} onClose={() => setOpen(false)} />
    </>
  );
}
