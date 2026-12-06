'use client';

import '@/lib/pwa/install';
import { CssBaseline, ThemeProvider } from '@mui/material';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { ServiceWorkerRegistrar } from '@/components/ServiceWorkerRegistrar';
import { SyncProvider } from '@/lib/sync/sync-context';
import { theme } from './theme';

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());

  return (
    <QueryClientProvider client={queryClient}>
      <SyncProvider>
        <ThemeProvider theme={theme}>
          <CssBaseline />
          <ServiceWorkerRegistrar />
          {children}
        </ThemeProvider>
      </SyncProvider>
    </QueryClientProvider>
  );
}
