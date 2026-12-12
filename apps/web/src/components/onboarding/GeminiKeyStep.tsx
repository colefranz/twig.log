'use client';

import { Alert, Stack, Typography } from '@mui/material';
import { GeminiKeyForm } from '@/components/GeminiKeyForm';
import { useGeminiKeyEditor } from '@/hooks/useGeminiKeyEditor';
import { OnboardingActions } from './OnboardingActions';
import { useOnboardingNavigation } from './navigation';
import type { OnboardingStepProps } from './steps';
import { useOnboardingProfile } from './useOnboardingProfile';

export function GeminiKeyStep({ person, isNewProfile }: OnboardingStepProps) {
  const { next, back } = useOnboardingNavigation();
  const { discard, canDiscard } = useOnboardingProfile({
    person,
    isNewProfile,
  });
  const editor = useGeminiKeyEditor();

  const handleContinue = () => {
    if (!editor.value.trim()) {
      return;
    }

    if (editor.isDirty) {
      editor.save();
    }

    next();
  };

  const handleBack = () => {
    if (discard.isPending) {
      return;
    }

    if (!canDiscard) {
      back();
      return;
    }

    discard.mutate(undefined, { onSuccess: back });
  };

  return (
    <Stack sx={{ flex: 1 }} spacing={3}>
      <Stack spacing={1.5}>
        <Typography variant="h4" component="h1">
          Add your free AI key
        </Typography>
        <Typography color="text.secondary">
          twig.log uses Google&rsquo;s Gemini for AI logging and photo analysis.
          It runs from your browser with your own key, so there is no
          subscription and no twig.log account.
        </Typography>
      </Stack>

      <GeminiKeyForm editor={editor} />

      {editor.error && <Alert severity="error">{editor.error}</Alert>}

      {discard.error && <Alert severity="error">{discard.error.message}</Alert>}

      <OnboardingActions
        primaryLabel={editor.isDirty ? 'Save and continue' : 'Continue'}
        primaryDisabled={!editor.value.trim()}
        backPending={discard.isPending}
        onBack={handleBack}
        onPrimary={handleContinue}
      />
    </Stack>
  );
}
