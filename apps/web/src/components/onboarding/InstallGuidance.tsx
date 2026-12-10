'use client';

import {
  AddToHomeScreen as AddToHomeScreenIcon,
  IosShare as IosShareIcon,
} from '@mui/icons-material';
import { Alert, Box, Button, Stack, Typography } from '@mui/material';
import { useState } from 'react';
import { usePlatform, type Platform } from '@/hooks/usePlatform';
import {
  promptInstall,
  useCanPromptInstall,
  type InstallOutcome,
} from '@/lib/pwa/install';

type InstructionPlatform = Exclude<Platform, 'ios'>;

const INSTRUCTIONS: Record<InstructionPlatform, readonly string[]> = {
  android: [
    'Open the browser menu.',
    'Choose Install app (or Add to Home screen).',
    'Confirm.',
  ],
  desktop: [
    'Look for the install icon at the right end of the address bar, or open the browser menu.',
    'Choose Install twig.log.',
  ],
};

export function InstallGuidance() {
  const canPrompt = useCanPromptInstall();
  const platform = usePlatform();
  const [outcome, setOutcome] = useState<InstallOutcome>(null);
  const [isPending, setIsPending] = useState(false);

  const handleInstall = async () => {
    setIsPending(true);
    const result = await promptInstall();
    setIsPending(false);
    setOutcome(result);
  };

  return (
    <Stack spacing={2}>
      <Typography variant="body2" color="text.secondary">
        Open twig.log full screen from your home screen. It works offline and
        asks for no permissions beyond what your browser already has.
      </Typography>

      {outcome === 'accepted' ? (
        <Alert severity="success">twig.log is on your home screen.</Alert>
      ) : (
        <>
          {canPrompt ? (
            <Box>
              <Button
                variant="contained"
                startIcon={<AddToHomeScreenIcon />}
                disabled={isPending}
                onClick={handleInstall}
              >
                Add to home screen
              </Button>
            </Box>
          ) : platform === 'ios' ? (
            <IosInstallCue />
          ) : (
            <InstructionList platform={platform} />
          )}

          {outcome === 'dismissed' && (
            <Alert severity="info">
              No problem. You can install it later from Account.
            </Alert>
          )}
        </>
      )}
    </Stack>
  );
}

function IosInstallCue() {
  return (
    <Stack
      direction="row"
      spacing={1}
      sx={{ alignItems: 'center', color: 'text.secondary' }}
    >
      <IosShareIcon fontSize="small" />
      <Typography variant="body2" color="text.secondary">
        Share &rarr; Add to Home Screen. Takes a few seconds — no App Store
        download.
      </Typography>
    </Stack>
  );
}

function InstructionList({ platform }: { platform: InstructionPlatform }) {
  return (
    <Box component="ol" sx={{ m: 0, pl: 2.5, display: 'grid', rowGap: 0.75 }}>
      {INSTRUCTIONS[platform].map((item) => (
        <Typography
          key={item}
          component="li"
          variant="body2"
          color="text.secondary"
        >
          {item}
        </Typography>
      ))}
    </Box>
  );
}
