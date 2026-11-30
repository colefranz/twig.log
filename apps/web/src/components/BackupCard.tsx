'use client';

import { Card, CardContent, Divider, Stack, Typography } from '@mui/material';
import type { ReactNode } from 'react';

export function BackupCard({ children }: { children: ReactNode }) {
  return (
    <Card variant="outlined">
      <CardContent>
        <Stack spacing={2} divider={<Divider />}>
          <div>
            <Typography variant="h6">Backup & Restore</Typography>
            <Typography variant="body2" color="text.secondary">
              Keep a copy in Google Drive, as a file you own, or both.
            </Typography>
          </div>
          {children}
        </Stack>
      </CardContent>
    </Card>
  );
}
