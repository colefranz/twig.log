'use client';

import { Button, Container, Stack, Typography } from '@mui/material';
import Link from 'next/link';

export default function NotFound() {
  return (
    <Container maxWidth="sm" sx={{ py: 10 }}>
      <Stack spacing={2} sx={{ alignItems: 'flex-start' }}>
        <Typography variant="h4">Page not found</Typography>
        <Typography variant="body2" color="text.secondary">
          That page does not exist in this copy of the app.
        </Typography>
        <Button component={Link} href="/home" variant="contained">
          Go to Home
        </Button>
      </Stack>
    </Container>
  );
}
