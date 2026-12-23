'use client';

import { Box } from '@mui/material';
import { alpha } from '@mui/material/styles';
import type { NutrientPresentation } from '@/core/shared/nutrient-presentation';

interface NutrientProgressBarProps {
  nutrient: NutrientPresentation;
  current: number;
  target: number;
  planned?: number;
}

export function NutrientProgressBar({
  nutrient,
  current,
  target,
  planned = 0,
}: NutrientProgressBarProps) {
  const eatenPercentage = Math.min(
    100,
    nutrient.progress(current, target) * 100,
  );
  const plannedPercentage = Math.max(
    0,
    Math.min(100 - eatenPercentage, nutrient.progress(planned, target) * 100),
  );

  return (
    <Box
      role="progressbar"
      aria-label={`${nutrient.label}: ${current} of ${target} ${nutrient.unit} eaten, ${planned} planned`}
      aria-valuemin={0}
      aria-valuemax={target}
      aria-valuenow={Math.min(current, target)}
      sx={{
        position: 'relative',
        height: 8,
        borderRadius: 999,
        overflow: 'hidden',
        backgroundColor: (theme) => alpha(theme.palette.text.primary, 0.07),
      }}
    >
      <Box
        sx={{
          position: 'absolute',
          inset: 0,
          width: `${eatenPercentage}%`,
          borderRadius: 999,
          backgroundColor: (theme) => theme.palette[nutrient.color].main,
          transition: 'width 0.3s ease',
        }}
      />
      {plannedPercentage > 0 && (
        <Box
          sx={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            left: `${eatenPercentage}%`,
            width: `${plannedPercentage}%`,
            backgroundColor: 'info.main',
            transition: 'width 0.3s ease',
          }}
        />
      )}
    </Box>
  );
}
