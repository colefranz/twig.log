'use client';

import {
  estimateMaintenanceCalories,
  TDEE_GOAL_CALORIE_FLOOR,
  tdeeTargets,
  type TdeeProfile,
} from '@branz/contracts';
import { Stack, Typography } from '@mui/material';

interface TdeeSummaryProps {
  readonly profile: TdeeProfile;
}

export function TdeeSummary({ profile }: TdeeSummaryProps) {
  const maintenance = estimateMaintenanceCalories(profile);
  const targets = tdeeTargets(profile);
  const delta = targets.calories - maintenance;

  return (
    <Stack
      spacing={0.5}
      sx={{
        p: 1.5,
        borderRadius: 2,
        backgroundColor: 'action.hover',
      }}
    >
      <Typography
        variant="subtitle2"
        aria-live="polite"
        sx={{ color: 'text.primary' }}
      >
        Maintenance ≈ {maintenance} kcal/day
      </Typography>
      <Typography variant="body2">
        Goal target ≈ {targets.calories} kcal/day
        {delta !== 0 && ` (${delta > 0 ? '+' : ''}${delta} kcal)`}
      </Typography>
      <Typography variant="body2">
        Protein {targets.protein} g · Carbs {targets.carbs} g · Fat{' '}
        {targets.fat} g · Fibre {targets.fibre} g
      </Typography>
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
