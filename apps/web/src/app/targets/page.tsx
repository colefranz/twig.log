'use client';

import { Container, Stack, Typography } from '@mui/material';
import { TargetsEditor } from '@/components/TargetsEditor';
import { useActivePerson } from '@/hooks/useActivePerson';

export default function TargetsPage() {
  const { person } = useActivePerson();

  if (!person) {
    return null;
  }

  return (
    <Container maxWidth="sm" sx={{ py: 4 }}>
      <Stack spacing={3}>
        <Typography variant="h5" sx={{ fontWeight: 600 }}>
          Targets
        </Typography>
        <TargetsEditor person={person} />
      </Stack>
    </Container>
  );
}
