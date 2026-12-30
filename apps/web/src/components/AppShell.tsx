'use client';

import {
  AccountCircleOutlined as AccountIcon,
  HomeOutlined as HomeIcon,
  LogoutOutlined as LogoutIcon,
  RestaurantMenuOutlined as CatalogIcon,
  SettingsOutlined as SettingsIcon,
  TrendingUpOutlined as TrendsIcon,
} from '@mui/icons-material';
import {
  Avatar,
  BottomNavigation,
  BottomNavigationAction,
  Box,
  ButtonBase,
  Chip,
  Container,
  Menu,
  MenuItem,
  Paper,
  Stack,
  Tab,
  Tabs,
  Typography,
} from '@mui/material';
import { useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { BrandMark } from '@/components/BrandMark';
import { ToastViewport } from '@/components/ToastViewport';
import { OfflineBanner } from '@/components/OfflineBanner';
import { APP_HEADER_HEIGHT } from '@/lib/app-header';
import { clearStoredUser, useActiveUser } from '@/lib/auth';
import { useToast } from '@/lib/toast/toast-context';
import {
  SAFE_AREA_BOTTOM,
  SAFE_AREA_LEFT,
  SAFE_AREA_RIGHT,
  SAFE_AREA_TOP,
} from '@/lib/safe-area';

const NAV_ITEMS = [
  { href: '/home', label: 'Home', icon: <HomeIcon /> },
  { href: '/trends', label: 'Trends', icon: <TrendsIcon /> },
  { href: '/catalog', label: 'Catalog', icon: <CatalogIcon /> },
  { href: '/account', label: 'Account', icon: <AccountIcon /> },
] as const;

function normalizePathname(pathname: string): string {
  return pathname.replace(/\/+$/, '') || '/';
}

function getActiveHref(pathname: string) {
  const normalized = normalizePathname(pathname);
  return NAV_ITEMS.find((item) => item.href === normalized)?.href ?? false;
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const user = useActiveUser();
  const { clearToasts } = useToast();
  const [menuAnchorEl, setMenuAnchorEl] = useState<HTMLElement | null>(null);

  const normalizedPathname = normalizePathname(pathname);

  if (
    normalizedPathname === '/sign-in' ||
    normalizedPathname === '/privacy' ||
    normalizedPathname === '/terms' ||
    normalizedPathname.startsWith('/onboarding')
  ) {
    return children;
  }

  const activeHref = getActiveHref(pathname);

  const handleLogout = () => {
    setMenuAnchorEl(null);
    clearStoredUser();
    clearToasts();
    queryClient.clear();
    router.replace('/sign-in');
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100dvh' }}>
      <Box
        component="header"
        sx={{
          position: 'sticky',
          top: 0,
          zIndex: 'appBar',
          pt: SAFE_AREA_TOP,
          pl: SAFE_AREA_LEFT,
          pr: SAFE_AREA_RIGHT,
          backgroundColor: 'background.default',
          borderBottom: 1,
          borderColor: 'divider',
        }}
      >
        <Container maxWidth="sm">
          <Stack
            direction="row"
            sx={{
              height: APP_HEADER_HEIGHT,
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 2,
            }}
          >
            <Stack direction="row" sx={{ alignItems: 'center', gap: 2 }}>
              <Stack
                direction="row"
                component={Link}
                href="/info"
                sx={{
                  alignItems: 'center',
                  gap: 1,
                  '&:hover': { color: 'primary.main' },
                }}
              >
                <BrandMark size={26} alt="" />
                <Typography variant="h6" sx={{ fontWeight: 700 }}>
                  twig.log
                </Typography>
              </Stack>
              {user && (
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
              )}
            </Stack>
            {user && (
              <>
                <ButtonBase
                  aria-label={`Account for ${user}`}
                  aria-haspopup="menu"
                  aria-expanded={menuAnchorEl ? 'true' : undefined}
                  onClick={(event) =>
                    setMenuAnchorEl(event.currentTarget as HTMLElement)
                  }
                  sx={{ borderRadius: 999 }}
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
                </ButtonBase>
                <Menu
                  anchorEl={menuAnchorEl}
                  open={Boolean(menuAnchorEl)}
                  onClose={() => setMenuAnchorEl(null)}
                >
                  <MenuItem
                    component={Link}
                    href="/account"
                    onClick={() => setMenuAnchorEl(null)}
                  >
                    <SettingsIcon fontSize="small" sx={{ mr: 1.5 }} />
                    Settings
                  </MenuItem>
                  <MenuItem onClick={handleLogout}>
                    <LogoutIcon fontSize="small" sx={{ mr: 1.5 }} />
                    Logout
                  </MenuItem>
                </Menu>
              </>
            )}
          </Stack>
        </Container>
      </Box>

      <OfflineBanner />

      <Box
        component="main"
        sx={{
          flexGrow: 1,
          pl: SAFE_AREA_LEFT,
          pr: SAFE_AREA_RIGHT,
          pb: {
            xs: user ? `calc(72px + ${SAFE_AREA_BOTTOM})` : 0,
            md: 0,
          },
        }}
      >
        {children}
      </Box>

      {user && (
        <Paper
          elevation={0}
          sx={{
            position: 'fixed',
            bottom: 0,
            left: 0,
            right: 0,
            zIndex: 'appBar',
            display: { xs: 'block', md: 'none' },
            pb: SAFE_AREA_BOTTOM,
            pl: SAFE_AREA_LEFT,
            pr: SAFE_AREA_RIGHT,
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
      )}

      <ToastViewport />
    </Box>
  );
}
