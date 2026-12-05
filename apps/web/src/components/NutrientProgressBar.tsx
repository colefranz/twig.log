'use client';

import { Box } from '@mui/material';
import { alpha } from '@mui/material/styles';
import type { ThemeColor } from '@/app/theme';

interface NutrientProgressBarProps {
  label: string;
  current: number;
  target: number;
  unit: string;
  color: ThemeColor;
  planned?: number;
}

function percentageOf(value: number, target: number): number {
  return target > 0 ? (value / target) * 100 : 0;
}

export function NutrientProgressBar({
  label,
  current,
  target,
  unit,
  color,
  planned = 0,
}: NutrientProgressBarProps) {
  const eatenPercentage = Math.min(100, percentageOf(current, target));
  const plannedPercentage = Math.max(
    0,
    Math.min(100 - eatenPercentage, percentageOf(planned, target)),
  );

  return (
    <Box
      role="progressbar"
      aria-label={`${label}: ${current} of ${target} ${unit} eaten, ${planned} planned`}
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
          backgroundColor: (theme) => theme.palette[color].main,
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
