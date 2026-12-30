'use client';

import { Divider, Stack, Typography } from '@mui/material';
import { pickNutrients, type LogEntry } from '@branz/contracts';
import { AiIcon } from '@/components/AiIcon';
import { NutrientValues } from '@/components/NutrientValues';
import { NutrientVisibilityProvider } from '@/components/NutrientVisibilityProvider';
import { useActivePerson } from '@/hooks/useActivePerson';

interface LoggedItemToastContentProps {
  entry: LogEntry;
  rationale?: string;
}

export function LoggedItemToastContent({
  entry,
  rationale,
}: LoggedItemToastContentProps) {
  const { person } = useActivePerson({ redirectToSignIn: false });
  const statusLabel = entry.status === 'planned' ? 'Planned' : 'Logged';
  const trimmedRationale = rationale?.trim();

  if (!person) {
    return null;
  }

  return (
    <NutrientVisibilityProvider states={person.nutrientStates}>
      <Stack role="status" aria-label={`${statusLabel}: ${entry.name}`}>
        <Stack spacing={0.25} sx={{ pl: 2, pr: 1, py: 1.5, minWidth: 0 }}>
          <Typography
            variant="overline"
            color={entry.status === 'planned' ? 'info.main' : 'primary.main'}
            sx={{ lineHeight: 1.1, fontWeight: 600 }}
          >
            {statusLabel}
          </Typography>
          <Typography variant="subtitle1" noWrap>
            {entry.name}
          </Typography>
          <Typography variant="body2" component="div">
            <NutrientValues nutrients={pickNutrients(entry)} />
          </Typography>
        </Stack>
        {trimmedRationale && (
          <>
            <Divider />
            <Stack
              direction="row"
              spacing={1}
              sx={{ alignItems: 'flex-start', px: 2, py: 1.25 }}
            >
              <AiIcon
                sx={{
                  fontSize: 15,
                  mt: '2px',
                  flexShrink: 0,
                  color: 'secondary.main',
                }}
              />
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ lineHeight: 1.45 }}
              >
                {trimmedRationale}
              </Typography>
            </Stack>
          </>
        )}
      </Stack>
    </NutrientVisibilityProvider>
  );
}
