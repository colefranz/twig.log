'use client';

import { Stack, Typography } from '@mui/material';

type AppIntroProps = {
  title?: string;
};

export function AppIntro({ title = 'twig.log' }: AppIntroProps) {
  return (
    <Stack spacing={1.5}>
      <Stack spacing={1}>
        <Typography variant="h4" component="h1">
          {title}
        </Typography>
        <Typography color="text.secondary">
          A free, local-first nutrition and macro tracker. Log meals in plain
          text or with photos, plan ahead, and see how the day is going against
          your targets.
        </Typography>
      </Stack>
      <Typography variant="body2" color="text.secondary">
        Your food log, catalog, and targets stay on this device, so manual
        logging works offline. If you choose, twig.log keeps a backup snapshot
        synced automatically to an unlisted gist in your own GitHub account. AI
        logging runs in your browser with your own Gemini key.
      </Typography>
    </Stack>
  );
}
