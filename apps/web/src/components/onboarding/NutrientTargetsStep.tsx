'use client';

import { emptyNutrientValues, type PersonSummary } from '@branz/contracts';
import { Alert, Stack, Typography } from '@mui/material';
import { DailyNutrientsEditor } from '@/components/DailyNutrientsEditor';
import { NutritionPrompt } from '@/components/NutritionPrompt';
import { useNutrientSettingsSession } from '@/hooks/useNutrientSettingsSession';
import { useAiAvailability } from '@/lib/ai/useAiAvailability';
import { OnboardingActions } from './OnboardingActions';
import { useOnboardingNavigation } from './navigation';
import type { OnboardingStepProps } from './steps';

const EMPTY_VALUES = emptyNutrientValues();

export function NutrientTargetsStep({ person }: OnboardingStepProps) {
  if (!person) {
    return null;
  }

  return <TargetsForm person={person} />;
}

function TargetsForm({ person }: { person: PersonSummary }) {
  const { next } = useOnboardingNavigation();
  const { reason: aiDisabledReason } = useAiAvailability();
  const session = useNutrientSettingsSession(person);
  const { draft, suggestion, status } = session;

  const handleContinue = async () => {
    if (status.isDirty) {
      const saved = await session.save();

      if (!saved) {
        return;
      }
    }

    next();
  };

  return (
    <Stack sx={{ flex: 1 }} spacing={3}>
      <Stack spacing={1.5}>
        <Typography variant="h4" component="h1">
          Set your daily targets
        </Typography>
        <Typography color="text.secondary">
          Choose what to target and what to simply track. These start with
          sensible defaults and can change any time in Account.
        </Typography>
      </Stack>

      <NutritionPrompt
        prompt={suggestion.profileText}
        placeholder="Describe yourself (age, weight, gender, goals)... e.g., 37 year old, 170 pound male, moderately active, want to lose/gain weight..."
        submitLabel="Suggest Targets"
        isSubmitting={suggestion.isPending}
        submitDisabled={suggestion.submitDisabled}
        aiDisabledReason={aiDisabledReason}
        rationale={suggestion.rationale}
        onChange={suggestion.setProfileText}
        onSubmit={suggestion.submit}
      />

      <DailyNutrientsEditor
        key={draft.formVersion}
        targets={draft.targets}
        states={draft.states}
        order={draft.order}
        values={EMPTY_VALUES}
        onTargetChange={draft.setTarget}
        onMove={draft.moveNutrient}
      />

      {status.error && <Alert severity="error">{status.error}</Alert>}

      <OnboardingActions
        primaryLabel="Continue"
        primaryDisabled={status.isSaving || suggestion.isPending}
        primaryPending={status.isSaving}
        onPrimary={handleContinue}
      />
    </Stack>
  );
}
