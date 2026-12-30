'use client';

import { targetRange } from '@branz/contracts';
import { StarRounded as StarIcon } from '@mui/icons-material';
import { Box } from '@mui/material';
import { alpha, type Theme } from '@mui/material/styles';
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

function barTrackColor(theme: Theme): string {
  return `color-mix(in srgb, ${theme.palette.text.primary} 7%, ${theme.palette.background.paper})`;
}

function RangeMarker({ percent }: { readonly percent: number }) {
  return (
    <Box
      aria-hidden
      sx={{
        position: 'absolute',
        top: 0,
        bottom: 0,
        left: `${percent}%`,
        width: 4,
        transform: 'translateX(-50%)',
        backgroundColor: (theme) => alpha(theme.palette.text.primary, 0.55),
        borderLeft: '1px solid',
        borderRight: '1px solid',
        borderColor: barTrackColor,
      }}
    />
  );
}

export function NutrientProgressBar({
  nutrient,
  current,
  target,
  planned = 0,
}: NutrientProgressBarProps) {
  const range = targetRange(nutrient.key, target);
  const {
    minPercent,
    maxPercent,
    targetPercent,
    eatenPercent,
    plannedPercent,
    domainMax,
  } = targetBarScale(range, current, planned, target);

  return (
    <Box sx={{ position: 'relative' }}>
      <Box
        role="progressbar"
        aria-label={`${nutrient.label}: ${current} of ${formatTargetRange(range)} ${nutrient.unit} eaten, ${planned} planned`}
        aria-valuemin={0}
        aria-valuemax={Math.ceil(domainMax)}
        aria-valuenow={Math.min(current, Math.ceil(domainMax))}
        sx={{
          position: 'relative',
          height: 8,
          borderRadius: 999,
          overflow: 'hidden',
          backgroundColor: barTrackColor,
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
        {range.min > 0 && <RangeMarker percent={minPercent} />}
        <RangeMarker percent={maxPercent} />
      </Box>
      {range.max > 0 && (
        <StarIcon
          aria-hidden
          sx={{
            position: 'absolute',
            left: `${targetPercent}%`,
            bottom: 'calc(100% + 1px)',
            width: 10,
            height: 10,
            transform: 'translateX(-50%)',
            color: 'warning.main',
            pointerEvents: 'none',
          }}
        />
      )}
    </Box>
  );
}
