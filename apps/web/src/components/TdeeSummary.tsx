'use client';

import {
  estimateMaintenanceCalories,
  TDEE_GOAL_CALORIE_FLOOR,
  targetRange,
  tdeeTargets,
  type TargetRange,
  type TdeeProfile,
} from '@branz/contracts';
import { Box, Stack, Typography } from '@mui/material';
import {
  formatTargetRange,
  nutrientPresentation,
  type NutrientPresentation,
} from '@/core/shared/nutrient-presentation';

const MACRO_KEYS = ['protein', 'carbs', 'fat', 'fibre'] as const;

const MACRO_KCAL_PER_GRAM: Record<(typeof MACRO_KEYS)[number], number> = {
  protein: 4,
  carbs: 4,
  fat: 9,
  fibre: 2,
};

interface MacroSegment {
  readonly key: (typeof MACRO_KEYS)[number];
  readonly presentation: NutrientPresentation;
  readonly grams: number;
  readonly range: TargetRange;
  readonly kcal: number;
}

interface TdeeSummaryProps {
  readonly profile: TdeeProfile;
}

export function TdeeSummary({ profile }: TdeeSummaryProps) {
  const maintenance = estimateMaintenanceCalories(profile);
  const targets = tdeeTargets(profile);
  const calorieRange = targetRange('calories', targets.calories);
  const macros: MacroSegment[] = MACRO_KEYS.map((key) => ({
    key,
    presentation: nutrientPresentation(key),
    grams: targets[key],
    range: targetRange(key, targets[key]),
    kcal: targets[key] * MACRO_KCAL_PER_GRAM[key],
  }));

  return (
    <Stack
      spacing={1.5}
      sx={{
        p: 2,
        borderRadius: 2,
        backgroundColor: 'action.hover',
      }}
    >
      <Typography variant="subtitle2" sx={{ color: 'text.primary' }}>
        Calculated Daily Target
      </Typography>

      <Stack
        direction="row"
        spacing={3}
        useFlexGap
        aria-live="polite"
        sx={{ flexWrap: 'wrap' }}
      >
        <TargetStat label="Maintenance" value={`≈ ${maintenance} kcal/day`} />
        <TargetStat
          label="Goal Target"
          value={`≈ ${formatTargetRange(calorieRange)} kcal/day`}
        />
      </Stack>

      <Box
        role="img"
        aria-label={macroBarLabel(macros)}
        sx={{
          display: 'flex',
          gap: '2px',
          height: 10,
          borderRadius: 999,
          overflow: 'hidden',
        }}
      >
        {macros.map((macro) => (
          <Box
            key={macro.key}
            sx={{
              flex: macro.kcal,
              bgcolor: `${macro.key}.main`,
            }}
          />
        ))}
      </Box>

      <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap' }}>
        {macros.map((macro) => (
          <Stack
            key={macro.key}
            direction="row"
            spacing={0.75}
            sx={{ alignItems: 'center' }}
          >
            <Box
              sx={{
                width: 8,
                height: 8,
                borderRadius: '50%',
                bgcolor: `${macro.key}.main`,
                flexShrink: 0,
              }}
            />
            <Typography variant="body2" color="text.secondary">
              {macro.presentation.label} {formatTargetRange(macro.range)}g
            </Typography>
          </Stack>
        ))}
      </Stack>

      {targets.calories <= TDEE_GOAL_CALORIE_FLOOR && (
        <Typography variant="caption" color="warning.main">
          This target is at the {TDEE_GOAL_CALORIE_FLOOR} kcal minimum.
        </Typography>
      )}
      <Typography variant="caption" color="text.secondary">
        An estimate from your age, size, sex assigned at birth, activity, and
        weekly goal. Everyone varies, so adjust it if your weight drifts.
      </Typography>
    </Stack>
  );
}

interface TargetStatProps {
  readonly label: string;
  readonly value: string;
}

function TargetStat({ label, value }: TargetStatProps) {
  return (
    <Stack spacing={0.25}>
      <Typography variant="body2" color="text.secondary">
        {label}
      </Typography>
      <Typography
        variant="body1"
        sx={{ color: 'text.primary', fontVariantNumeric: 'tabular-nums' }}
      >
        {value}
      </Typography>
    </Stack>
  );
}

function macroBarLabel(macros: readonly MacroSegment[]): string {
  return macros
    .map(
      (macro) =>
        `${macro.presentation.label} ${formatTargetRange(macro.range)} grams`,
    )
    .join(', ');
}
