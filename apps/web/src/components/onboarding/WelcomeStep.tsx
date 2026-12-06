'use client';

import { Code as CodeIcon, Storage as StorageIcon } from '@mui/icons-material';
import { Box, Card, CardContent, Stack, Typography } from '@mui/material';
import { useState, type ReactNode } from 'react';
import { AiIcon } from '@/components/AiIcon';
import { OnboardingActions } from './OnboardingActions';
import { useOnboardingNavigation } from './navigation';
import type { OnboardingStepProps } from './steps';

const basePath = (process.env.NEXT_PUBLIC_BASE_PATH ?? '').replace(/\/$/, '');

export function WelcomeStep({ isReplay }: OnboardingStepProps) {
  const { next } = useOnboardingNavigation();

  return (
    <Stack sx={{ flex: 1 }} spacing={3}>
      <Stack spacing={1.5}>
        <Typography variant="h4" component="h1">
          Welcome to twig.log
        </Typography>
        <Typography color="text.secondary">
          A local-first nutrient tracker. Log a meal by typing it, snapping a
          photo, or entering it yourself. Plan ahead, and see how the day is
          going against your targets.
        </Typography>
      </Stack>

      <DemoMedia />

      <InfoCard
        icon={<AiIcon color="secondary" />}
        title="The sparkle means AI"
      >
        <Typography variant="body2" color="text.secondary">
          Whenever you see this sparkle, AI is reading your input and proposing
          nutrition estimates, meal ideas, or targets. You always see and edit
          the result before anything is saved. It runs on a free Gemini key
          {isReplay ? '.' : ' that you add next.'}
        </Typography>
      </InfoCard>

      <InfoCard
        icon={<StorageIcon color="disabled" fontSize="small" />}
        title="Your data stays with you"
      >
        <Typography variant="body2" color="text.secondary">
          Your log and targets are saved only on this device. There is no
          twig.log account and no server holding your data. When you use an AI
          action, the text or photo you submit goes to Google&rsquo;s Gemini API
          with your key; twig.log keeps no copy.
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Backups are optional. If you turn on Drive backup, a copy goes to your
          own Google Drive, and you can export a file at any time.
        </Typography>
      </InfoCard>

      <InfoCard
        icon={<CodeIcon color="disabled" fontSize="small" />}
        title="Open source, in plain English"
      >
        <Typography variant="body2" color="text.secondary">
          The code behind twig.log is public. Anyone can read it, check exactly
          what it does, or run their own copy. There are no ads, no
          subscriptions, and no tracking.
        </Typography>
      </InfoCard>

      <OnboardingActions
        primaryLabel={isReplay ? 'Done' : 'Continue'}
        onPrimary={next}
      />
    </Stack>
  );
}

function DemoMedia() {
  const [isMissing, setIsMissing] = useState(false);

  return (
    <Box
      sx={{
        aspectRatio: '16 / 10',
        borderRadius: 3,
        overflow: 'hidden',
        border: 1,
        borderColor: 'divider',
        backgroundColor: 'action.hover',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {isMissing ? (
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{ textAlign: 'center', px: 3 }}
        >
          A quick demo of twig.log in action will appear here.
        </Typography>
      ) : (
        <Box
          component="img"
          src={`${basePath}/onboarding/demo.gif`}
          alt="Screen recording of logging a meal in twig.log"
          decoding="async"
          onError={() => setIsMissing(true)}
          sx={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            display: 'block',
          }}
        />
      )}
    </Box>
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
