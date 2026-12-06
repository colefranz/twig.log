'use client';

import {
  emptyNutrientValues,
  nutrientMode,
  orderedNutrientKeys,
  type NutrientStates,
  type NutrientTargets,
  type NutrientValues,
  type PersonSummary,
} from '@branz/contracts';
import {
  RestartAlt as RestartAltIcon,
  Tune as TuneIcon,
} from '@mui/icons-material';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  IconButton,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import {
  DailyNutrientsEditor,
  DailyNutrientsHeader,
} from '@/components/DailyNutrientsEditor';
import { NutrientProgressBar } from '@/components/NutrientProgressBar';
import { NutritionPrompt } from '@/components/NutritionPrompt';
import { useNutrientSettingsSession } from '@/hooks/useNutrientSettingsSession';
import { useAiAvailability } from '@/lib/ai/useAiAvailability';
import {
  nutrientPresentation,
  type NutrientPresentation,
} from '@/lib/nutrient-presentation';

interface NutrientSummaryCardProps {
  person: PersonSummary;
  totals: NutrientValues;
  plannedTotals?: NutrientValues;
  targets: NutrientTargets;
  states: NutrientStates;
}

interface NutrientRowProps {
  nutrient: NutrientPresentation;
  current: number;
  planned: number;
  target: number;
}

function NutrientRow({ nutrient, current, planned, target }: NutrientRowProps) {
  return (
    <Box>
      <Stack direction="row" sx={{ justifyContent: 'space-between', mb: 0.5 }}>
        <Typography variant="body2" sx={{ fontWeight: 600 }}>
          {nutrient.label}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {nutrient.formatWithTarget(current, target)}
          {planned > 0 && (
            <Box component="span" sx={{ color: 'info.main' }}>
              {` (+${planned} planned)`}
            </Box>
          )}
        </Typography>
      </Stack>
      {target > 0 && (
        <NutrientProgressBar
          nutrient={nutrient}
          current={current}
          planned={planned}
          target={target}
        />
      )}
    </Box>
  );
}

const EMPTY_TOTALS: NutrientValues = emptyNutrientValues();

export function NutrientSummaryCard({
  person,
  totals,
  plannedTotals = EMPTY_TOTALS,
  targets,
  states,
}: NutrientSummaryCardProps) {
  const { reason: aiDisabledReason } = useAiAvailability();
  const session = useNutrientSettingsSession(person);
  const { draft, suggestion, status } = session;

  return (
    <Card variant="outlined">
      <CardContent>
        <Stack spacing={2}>
          <DailyNutrientsHeader
            action={
              <Stack direction="row" spacing={0.5}>
                {status.isEditing && (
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
                )}
                <Tooltip
                  title={
                    status.isEditing
                      ? 'Save and stop editing'
                      : 'Edit nutrient targets'
                  }
                >
                  <IconButton
                    edge="end"
                    size="small"
                    aria-label={
                      status.isEditing
                        ? 'Save and stop editing'
                        : 'Edit nutrient targets'
                    }
                    aria-pressed={status.isEditing}
                    disabled={status.isSaving}
                    onClick={status.isEditing ? session.finish : session.begin}
                  >
                    <TuneIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              </Stack>
            }
          />

          {status.isEditing ? (
            <>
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

              <Stack
                direction="row"
                spacing={1}
                sx={{ justifyContent: 'flex-end' }}
              >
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
            </>
          ) : (
            orderedNutrientKeys(person.nutrientOrder, states).map((key) => (
              <NutrientRow
                key={key}
                nutrient={nutrientPresentation(key)}
                current={totals[key]}
                planned={plannedTotals[key]}
                target={
                  nutrientMode(states[key]) === 'target' ? targets[key] : 0
                }
              />
            ))
          )}
        </Stack>
      </CardContent>
    </Card>
  );
}
