'use client';

import type { NutrientValues } from '@branz/contracts';
import {
  RestartAlt as RestartAltIcon,
  Tune as TuneIcon,
} from '@mui/icons-material';
import { Alert, Button, IconButton, Stack, Tooltip } from '@mui/material';
import { DailyNutrientsEditor } from '@/components/DailyNutrientsEditor';
import { NutrientDisplay } from '@/components/NutrientDisplay';
import { NutritionPrompt } from '@/components/NutritionPrompt';
import type { NutrientSettingsSession } from '@/hooks/useNutrientSettingsSession';
import { useAiAvailability } from '@/lib/ai/useAiAvailability';

interface NutrientEditingProps {
  session: NutrientSettingsSession;
  totals: NutrientValues;
  plannedTotals: NutrientValues;
}

export function NutrientEditing({
  session,
  totals,
  plannedTotals,
}: NutrientEditingProps) {
  const { reason: aiDisabledReason } = useAiAvailability();
  const { draft, suggestion, status } = session;

  return (
    <NutrientDisplay
      action={
        <Stack direction="row" spacing={0.5}>
          <Tooltip title="Reset changes">
            <span>
              <IconButton
                size="small"
                aria-label="Reset nutrient changes"
                disabled={!status.isDirty || status.isSaving}
                onClick={session.reset}
              >
                <RestartAltIcon fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>
          <Tooltip title="Save and stop editing">
            <IconButton
              edge="end"
              size="small"
              aria-label="Save and stop editing"
              aria-pressed
              disabled={status.isSaving}
              onClick={session.finish}
            >
              <TuneIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Stack>
      }
    >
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
        values={totals}
        plannedValues={plannedTotals}
        onTargetChange={draft.setTarget}
        onMove={draft.moveNutrient}
      />

      {status.error && <Alert severity="error">{status.error}</Alert>}

      <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end' }}>
        <Button
          size="small"
          onClick={session.cancel}
          disabled={status.isSaving}
        >
          Cancel
        </Button>
        <Button
          size="small"
          variant="contained"
          onClick={session.save}
          disabled={!status.isDirty || status.isSaving}
        >
          {status.isSaving ? 'Saving...' : 'Save'}
        </Button>
      </Stack>
    </NutrientDisplay>
  );
}
