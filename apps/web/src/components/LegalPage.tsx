'use client';

import { Container, Stack, Typography } from '@mui/material';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { SAFE_AREA_BOTTOM, SAFE_AREA_TOP } from '@/lib/safe-area';

type LegalPageProps = {
  title: string;
  updated: string;
  children: ReactNode;
};

export function LegalPage({ title, updated, children }: LegalPageProps) {
  return (
    <Container
      maxWidth="sm"
      sx={{
        pt: `calc(${SAFE_AREA_TOP} + 48px)`,
        pb: `calc(${SAFE_AREA_BOTTOM} + 48px)`,
      }}
    >
      <Stack spacing={3}>
        <Stack spacing={0.5}>
          <Typography variant="h4" component="h1">
            {title}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Last updated {updated}
          </Typography>
        </Stack>

        {children}

        <Typography
          component={Link}
          href="/"
          variant="body2"
          sx={{ color: 'primary.main' }}
        >
          Back to twig.log
        </Typography>
      </Stack>
    </Container>
  );
}

type LegalSectionProps = {
  title: string;
  children: ReactNode;
};

export function LegalSection({ title, children }: LegalSectionProps) {
  return (
    <Stack component="section" spacing={1}>
      <Typography variant="subtitle1">{title}</Typography>
      {children}
    </Stack>
  );
}

export function LegalText({ children }: { children: ReactNode }) {
  return (
    <Typography variant="body2" color="text.secondary">
      {children}
    </Typography>
  );
}
