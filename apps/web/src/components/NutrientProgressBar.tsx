'use client';

import { targetRange } from '@branz/contracts';
import { Box } from '@mui/material';
import { alpha } from '@mui/material/styles';
import {
  formatTargetRange,
  type NutrientPresentation,
} from '@/core/shared/nutrient-presentation';
import { targetBarScale } from '@/lib/target-range-scale';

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
  const range = targetRange(nutrient.key, target);
  const { minPercent, maxPercent, eatenPercent, plannedPercent, domainMax } =
    targetBarScale(range, current, planned);

  return (
    <Box
      role="progressbar"
      aria-label={`${nutrient.label}: ${current} of ${formatTargetRange(range)} ${nutrient.unit} eaten, ${planned} planned`}
      aria-valuemin={0}
      aria-valuemax={Math.ceil(domainMax)}
      aria-valuenow={current}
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
          width: `${eatenPercent}%`,
          borderRadius: 999,
          backgroundColor: (theme) => theme.palette[nutrient.color].main,
          transition: 'width 0.3s ease',
        }}
      />
      {plannedPercent > 0 && (
        <Box
          sx={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            left: `${eatenPercent}%`,
            width: `${plannedPercent}%`,
            backgroundColor: 'info.main',
            transition: 'width 0.3s ease',
          }}
        />
      )}
      {range.min > 0 && (
        <Box
          aria-hidden
          sx={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            left: `${minPercent}%`,
            width: 2,
            transform: 'translateX(-50%)',
            bgcolor: 'text.primary',
            opacity: 0.3,
          }}
        />
      )}
      <Box
        aria-hidden
        sx={{
          position: 'absolute',
          top: 0,
          bottom: 0,
          left: `${maxPercent}%`,
          width: 2,
          transform: 'translateX(-50%)',
          bgcolor: 'text.primary',
          opacity: 0.55,
        }}
      />
    </Box>
  );
}
