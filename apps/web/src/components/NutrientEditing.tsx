'use client';

import type { NutrientValues } from '@branz/contracts';
import {
  RestartAlt as RestartAltIcon,
  Tune as TuneIcon,
} from '@mui/icons-material';
import { Alert, Button, IconButton, Stack, Tooltip } from '@mui/material';
import { DailyNutrientsEditor } from '@/components/DailyNutrientsEditor';
import { NutrientDisplay } from '@/components/NutrientDisplay';
import { TdeeCalculator } from '@/components/TdeeCalculator';
import type { NutrientSettingsSession } from '@/hooks/useNutrientSettingsSession';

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
  const { draft, tdee, status } = session;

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
      <TdeeCalculator
        key={`${draft.formVersion}-tdee`}
        profile={tdee.profile}
        disabled={status.isSaving}
        onApply={tdee.apply}
      />

      <DailyNutrientsEditor
        key={`${draft.formVersion}-editor`}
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
