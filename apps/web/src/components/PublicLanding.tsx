'use client';

import { Code as CodeIcon, Storage as StorageIcon } from '@mui/icons-material';
import {
  Box,
  Button,
  Card,
  CardContent,
  Container,
  Stack,
  Typography,
} from '@mui/material';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { AiIcon } from '@/components/AiIcon';
import { AppIntro } from '@/components/AppIntro';
import { BrandMark } from '@/components/BrandMark';
import { DemoCarousel } from '@/components/DemoCarousel';
import { SAFE_AREA_BOTTOM } from '@/lib/safe-area';

export function PublicLanding() {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100dvh' }}>
      <Container maxWidth="sm" sx={{ flexGrow: 1, pt: 4, pb: 6 }}>
        <Stack spacing={3}>
          <Stack
            spacing={2.5}
            sx={{ alignItems: 'center', textAlign: 'center' }}
          >
            <BrandMark size={96} />
            <AppIntro title="Welcome to twig.log" />
            <GetStartedButton />
          </Stack>

          <DemoCarousel />

          <InfoCard
            icon={<AiIcon color="secondary" />}
            title="The sparkle means AI"
          >
            <Typography variant="body2" color="text.secondary">
              Whenever you see this sparkle, AI is reading your input and
              proposing nutrition estimates. You always see and edit the result
              before anything is saved. It runs on a free Gemini key that you
              add during setup.
            </Typography>
          </InfoCard>

          <InfoCard
            icon={<StorageIcon color="disabled" fontSize="small" />}
            title="Your data stays with you"
          >
            <Typography variant="body2" color="text.secondary">
              Your log and targets are saved only on this device. There is no
              twig.log account and no server holding your data. When you use an
              AI action, the text or photo you submit goes to Google&rsquo;s
              Gemini API with your key; twig.log keeps no copy.
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Backups are optional. Enter a GitHub token once and a copy syncs
              automatically to an unlisted gist in your own account. You can
              also export a file at any time.
            </Typography>
          </InfoCard>

          <InfoCard
            icon={<CodeIcon color="disabled" fontSize="small" />}
            title="Open source, in plain English"
          >
            <Typography variant="body2" color="text.secondary">
              The code behind twig.log is public. Anyone can read it, check
              exactly what it does, or run their own copy. There are no ads, no
              subscriptions, and no tracking.
            </Typography>
          </InfoCard>

          <GetStartedButton />
        </Stack>
      </Container>

      <Box
        component="footer"
        sx={{
          borderTop: 1,
          borderColor: 'divider',
          pb: SAFE_AREA_BOTTOM,
        }}
      >
        <Container maxWidth="sm">
          <Stack
            direction="row"
            spacing={2}
            useFlexGap
            sx={{
              alignItems: 'center',
              justifyContent: 'space-between',
              py: 3,
            }}
          >
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
              <BrandMark size={24} alt="" />
              <Typography variant="body2" color="text.secondary">
                twig.log
              </Typography>
            </Stack>
            <Stack direction="row" spacing={2}>
              <Typography
                component={Link}
                href="/privacy"
                variant="body2"
                sx={{ '&:hover': { color: 'primary.main' } }}
              >
                Privacy Policy
              </Typography>
              <Typography
                component={Link}
                href="/terms"
                variant="body2"
                sx={{ '&:hover': { color: 'primary.main' } }}
              >
                Terms of Service
              </Typography>
            </Stack>
          </Stack>
        </Container>
      </Box>
    </Box>
  );
}

function GetStartedButton() {
  return (
    <Button
      component={Link}
      href="/sign-in"
      variant="contained"
      size="large"
      fullWidth
    >
      Get started
    </Button>
  );
}

interface InfoCardProps {
  readonly icon: ReactNode;
  readonly title: string;
  readonly children: ReactNode;
}

function InfoCard({ icon, title, children }: InfoCardProps) {
  return (
    <Card variant="outlined">
      <CardContent>
        <Stack spacing={1}>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            {icon}
            <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
              {title}
            </Typography>
          </Stack>
          {children}
        </Stack>
      </CardContent>
    </Card>
  );
}
