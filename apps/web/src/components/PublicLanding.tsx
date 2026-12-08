'use client';

import { Button, Container, Stack, Typography } from '@mui/material';
import Link from 'next/link';
import { AppIntro } from '@/components/AppIntro';

export function PublicLanding() {
  return (
    <Container maxWidth="sm" sx={{ py: 8 }}>
      <Stack spacing={3}>
        <AppIntro />

        <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
          <Button component={Link} href="/sign-in" variant="contained">
            Get started
          </Button>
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
  );
}
