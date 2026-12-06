'use client';

import { Stack, Typography } from '@mui/material';
import { GeminiKeyForm } from '@/components/GeminiKeyForm';
import { useGeminiKeyEditor } from '@/hooks/useGeminiKeyEditor';
import { OnboardingActions } from './OnboardingActions';
import { useOnboardingNavigation } from './navigation';

export function GeminiKeyStep() {
  const { next } = useOnboardingNavigation();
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

  return (
    <Stack sx={{ flex: 1 }} spacing={3}>
      <Stack spacing={1.5}>
        <Typography variant="h4" component="h1">
          Add your free AI key
        </Typography>
        <Typography color="text.secondary">
          twig.log uses Google&rsquo;s Gemini for AI logging, photo analysis,
          and meal ideas. It runs from your browser with your own key, so there
          is no subscription and no twig.log account.
        </Typography>
      </Stack>

      <GeminiKeyForm editor={editor} />

      <OnboardingActions
        primaryLabel={editor.isDirty ? 'Save and continue' : 'Continue'}
        primaryDisabled={!editor.value.trim()}
        hideBack
        onPrimary={handleContinue}
      />
    </Stack>
  );
}
