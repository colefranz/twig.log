'use client';

import '@/lib/pwa/install';
import { CssBaseline, ThemeProvider } from '@mui/material';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { ServiceWorkerRegistrar } from '@/components/ServiceWorkerRegistrar';
import { OfflineQueueProvider } from '@/lib/queue/offline-queue-context';
import { StorageProvider } from '@/lib/storage/storage-context';
import { SyncProvider } from '@/lib/sync/sync-context';
import { ToastProvider } from '@/lib/toast/toast-context';
import { theme } from './theme';

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <StorageProvider>
          <SyncProvider>
            <ToastProvider>
              <OfflineQueueProvider>
                <ServiceWorkerRegistrar />
                {children}
              </OfflineQueueProvider>
            </ToastProvider>
          </SyncProvider>
        </StorageProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
