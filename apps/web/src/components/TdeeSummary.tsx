'use client';

import {
  estimateMaintenanceCalories,
  tdeeTargets,
  type TdeeProfile,
} from '@branz/contracts';
import { Stack, Typography } from '@mui/material';

interface TdeeSummaryProps {
  readonly profile: TdeeProfile;
}

export function TdeeSummary({ profile }: TdeeSummaryProps) {
  const targets = tdeeTargets(profile);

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
        Maintenance ≈ {estimateMaintenanceCalories(profile)} kcal/day
      </Typography>
      <Typography variant="body2">
        Protein {targets.protein} g · Carbs {targets.carbs} g · Fat{' '}
        {targets.fat} g · Fibre {targets.fibre} g
      </Typography>
      <Typography variant="caption" color="text.secondary">
        An estimate from your age, size, sex assigned at birth, and activity.
        Everyone varies, so adjust it if your weight drifts.
      </Typography>
    </Stack>
  );
}
