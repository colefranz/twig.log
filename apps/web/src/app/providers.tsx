'use client';

import { CssBaseline, ThemeProvider } from '@mui/material';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { ServiceWorkerRegistrar } from '@/components/ServiceWorkerRegistrar';
import { StorageProvider } from '@/lib/storage/storage-context';
import { theme } from './theme';

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());

  return (
    <QueryClientProvider client={queryClient}>
      <StorageProvider>
        <ThemeProvider theme={theme}>
          <CssBaseline />
          <ServiceWorkerRegistrar />
          {children}
        </ThemeProvider>
      </StorageProvider>
    </QueryClientProvider>
  );
}
