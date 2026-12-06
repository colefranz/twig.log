'use client';

import {
  NUTRIENT_DEFINITIONS,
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
import { useState } from 'react';
import {
  DailyNutrientsEditor,
  DailyNutrientsHeader,
} from '@/components/DailyNutrientsEditor';
import { NutrientProgressBar } from '@/components/NutrientProgressBar';
import { NutritionPrompt } from '@/components/NutritionPrompt';
import { useNutrientSettings } from '@/hooks/useNutrientSettings';
import { useTargetSuggestions } from '@/hooks/useTargetSuggestions';
import { useAiAvailability } from '@/lib/ai/useAiAvailability';

interface NutrientSummaryCardProps {
  person: PersonSummary;
  totals: NutrientValues;
  plannedTotals?: NutrientValues;
  targets: NutrientTargets;
  states: NutrientStates;
}

interface NutrientRowProps {
  label: string;
  current: number;
  planned: number;
  target: number;
  unit: string;
  color: keyof typeof NUTRIENT_DEFINITIONS;
}

function NutrientRow({
  label,
  current,
  planned,
  target,
  unit,
  color,
}: NutrientRowProps) {
  return (
    <Box>
      <Stack direction="row" sx={{ justifyContent: 'space-between', mb: 0.5 }}>
        <Typography variant="body2" sx={{ fontWeight: 600 }}>
          {label}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {current}
          {planned > 0 && (
            <Box component="span" sx={{ color: 'info.main' }}>
              {` (+${planned} planned)`}
            </Box>
          )}
          {target > 0 ? ` / ${target} ${unit}` : ` ${unit}`}
        </Typography>
      </Stack>
      {target > 0 && (
        <NutrientProgressBar
          label={label}
          current={current}
          planned={planned}
          target={target}
          unit={unit}
          color={color}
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
  const settings = useNutrientSettings(person);
  const suggestions = useTargetSuggestions({
    person,
    states: settings.states,
    applyTargets: settings.applyRecommendedTargets,
  });
  const [isEditing, setIsEditing] = useState(false);
  const [formVersion, setFormVersion] = useState(0);

  const isDirty =
    settings.isDirty ||
    suggestions.normalizedProfile !== (person.nutritionProfile ?? null);

  const startEditing = () => {
    settings.reset();
    suggestions.reset();
    setIsEditing(true);
  };

  const cancelEditing = () => {
    settings.reset();
    suggestions.reset();
    setIsEditing(false);
  };

  const resetEditing = () => {
    settings.reset();
    suggestions.reset();
    setFormVersion((version) => version + 1);
  };

  const save = () => {
    settings.save(suggestions.normalizedProfile, () => setIsEditing(false));
  };

  const finishEditing = () => {
    if (!isDirty) {
      setIsEditing(false);
      return;
    }

    save();
  };

  const errorMessage = suggestions.error ?? settings.saveError;

  return (
    <Card variant="outlined">
      <CardContent>
        <Stack spacing={2}>
          <DailyNutrientsHeader
            action={
              <Stack direction="row" spacing={0.5}>
                {isEditing && (
                  <Tooltip title="Reset changes">
                    <span>
                      <IconButton
                        size="small"
                        aria-label="Reset nutrient changes"
                        disabled={!isDirty || settings.isSaving}
                        onClick={resetEditing}
                      >
                        <RestartAltIcon fontSize="small" />
                      </IconButton>
                    </span>
                  </Tooltip>
                )}
                <Tooltip
                  title={
                    isEditing
                      ? 'Save and stop editing'
                      : 'Edit nutrient targets'
                  }
                >
                  <IconButton
                    edge="end"
                    size="small"
                    aria-label={
                      isEditing
                        ? 'Save and stop editing'
                        : 'Edit nutrient targets'
                    }
                    aria-pressed={isEditing}
                    disabled={settings.isSaving}
                    onClick={isEditing ? finishEditing : startEditing}
                  >
                    <TuneIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              </Stack>
            }
          />

          {isEditing ? (
            <>
              <NutritionPrompt
                prompt={suggestions.profileText}
                placeholder="Describe yourself (age, weight, gender, goals)... e.g., 37 year old, 170 pound male, moderately active, want to lose/gain weight..."
                submitLabel="Suggest Targets"
                isSubmitting={suggestions.isPending}
                submitDisabled={suggestions.submitDisabled}
                aiDisabledReason={aiDisabledReason}
                rationale={suggestions.rationale}
                onChange={suggestions.setProfileText}
                onSubmit={suggestions.submit}
              />

              <DailyNutrientsEditor
                key={formVersion}
                targets={settings.targets}
                states={settings.states}
                order={settings.order}
                values={totals}
                plannedValues={plannedTotals}
                onTargetChange={settings.setTarget}
                onMove={settings.moveNutrient}
              />

              {errorMessage && <Alert severity="error">{errorMessage}</Alert>}

              <Stack
                direction="row"
                spacing={1}
                sx={{ justifyContent: 'flex-end' }}
              >
                <Button
                  size="small"
                  onClick={cancelEditing}
                  disabled={settings.isSaving}
                >
                  Cancel
                </Button>
                <Button
                  size="small"
                  variant="contained"
                  onClick={save}
                  disabled={!isDirty || settings.isSaving}
                >
                  {settings.isSaving ? 'Saving...' : 'Save'}
                </Button>
              </Stack>
            </>
          ) : (
            orderedNutrientKeys(person.nutrientOrder, states).map((key) => (
              <NutrientRow
                key={key}
                label={NUTRIENT_DEFINITIONS[key].label}
                current={totals[key]}
                planned={plannedTotals[key]}
                target={
                  nutrientMode(states[key]) === 'target' ? targets[key] : 0
                }
                unit={NUTRIENT_DEFINITIONS[key].unit}
                color={key}
              />
            ))
          )}
        </Stack>
      </CardContent>
    </Card>
  );
}
