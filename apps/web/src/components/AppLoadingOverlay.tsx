'use client';

import { Box } from '@mui/material';

export function AppLoadingOverlay() {
  return (
    <Box
      aria-busy
      sx={{
        position: 'fixed',
        inset: 0,
        zIndex: 'modal',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'background.default',
      }}
    ></Box>
  );
}
