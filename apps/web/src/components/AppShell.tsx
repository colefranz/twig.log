'use client';

import {
  AccountCircleOutlined as AccountIcon,
  HomeOutlined as HomeIcon,
  RestaurantMenuOutlined as CatalogIcon,
} from '@mui/icons-material';
import {
  Avatar,
  BottomNavigation,
  BottomNavigationAction,
  Box,
  Chip,
  Container,
  Paper,
  Stack,
  Tab,
  Tabs,
  Tooltip,
  Typography,
} from '@mui/material';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { OfflineBanner } from '@/components/OfflineBanner';
import { useActiveUser } from '@/lib/auth';

const NAV_ITEMS = [
  { href: '/', label: 'Today', icon: <HomeIcon /> },
  { href: '/catalog', label: 'Catalog', icon: <CatalogIcon /> },
  { href: '/account', label: 'Account', icon: <AccountIcon /> },
] as const;

function normalizePathname(pathname: string): string {
  return pathname.replace(/\/+$/, '') || '/';
}

function getActiveHref(pathname: string): string {
  const normalized = normalizePathname(pathname);
  return (
    NAV_ITEMS.find((item) => item.href === normalized)?.href ??
    NAV_ITEMS[0].href
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const user = useActiveUser();

  if (normalizePathname(pathname) === '/sign-in') {
    return children;
  }

  const activeHref = getActiveHref(pathname);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100dvh' }}>
      <Box
        component="header"
        sx={{
          position: 'sticky',
          top: 0,
          zIndex: 'appBar',
          backgroundColor: 'background.default',
          borderBottom: 1,
          borderColor: 'divider',
        }}
      >
        <Container maxWidth="sm">
          <Stack
            direction="row"
            sx={{
              height: 56,
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 2,
            }}
          >
            <Stack direction="row" sx={{ alignItems: 'center', gap: 2 }}>
              <Tooltip title="My first girlfriend called me Twig, and a log is a big twig. Also it's a logging app.">
                <Typography variant="h6" sx={{ fontWeight: 700 }}>
                  twig.log
                </Typography>
              </Tooltip>
              <Tabs
                value={activeHref}
                sx={{ display: { xs: 'none', md: 'flex' }, minHeight: 48 }}
              >
                {NAV_ITEMS.map((item) => (
                  <Tab
                    key={item.href}
                    component={Link}
                    href={item.href}
                    value={item.href}
                    label={item.label}
                    sx={{ minHeight: 48 }}
                  />
                ))}
              </Tabs>
            </Stack>
            {user && (
              <Link
                href="/account"
                aria-label={`Account for ${user}`}
                style={{ color: 'inherit' }}
              >
                <Chip
                  avatar={
                    <Avatar sx={{ textTransform: 'uppercase' }}>
                      {user.charAt(0)}
                    </Avatar>
                  }
                  label={user}
                  variant="outlined"
                  sx={{
                    maxWidth: 160,
                    textTransform: 'capitalize',
                    '& .MuiChip-label': {
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    },
                  }}
                />
              </Link>
            )}
          </Stack>
        </Container>
      </Box>

      <OfflineBanner />

      <Box component="main" sx={{ flexGrow: 1, pb: { xs: 9, md: 0 } }}>
        {children}
      </Box>

      <Paper
        elevation={0}
        sx={{
          position: 'fixed',
          bottom: 0,
          left: 0,
          right: 0,
          zIndex: 'appBar',
          display: { xs: 'block', md: 'none' },
          borderTop: 1,
          borderRight: 0,
          borderBottom: 0,
          borderLeft: 0,
          borderColor: 'divider',
          borderRadius: 0,
        }}
      >
        <BottomNavigation value={activeHref} showLabels>
          {NAV_ITEMS.map((item) => (
            <BottomNavigationAction
              key={item.href}
              component={Link}
              href={item.href}
              value={item.href}
              label={item.label}
              icon={item.icon}
            />
          ))}
        </BottomNavigation>
      </Paper>
    </Box>
  );
}
