'use client';

import { Box, Card, CardContent, Stack, Typography } from '@mui/material';
import { TrendChart } from '@/components/TrendChart';
import type { NutrientTrend } from '@/core/trends';
import {
  formatTargetRange,
  nutrientPresentation,
} from '@/core/shared/nutrient-presentation';

interface TrendCardProps {
  trend: NutrientTrend;
}

export function TrendCard({ trend }: TrendCardProps) {
  const nutrient = nutrientPresentation(trend.key);

  return (
    <Card variant="outlined">
      <CardContent sx={{ '&:last-child': { pb: 2 } }}>
        <Stack spacing={1.5}>
          <Stack
            direction="row"
            sx={{
              alignItems: 'flex-start',
              justifyContent: 'space-between',
              gap: 2,
            }}
          >
            <Stack direction="row" sx={{ alignItems: 'center', gap: 1 }}>
              <Box
                sx={{
                  width: 10,
                  height: 10,
                  borderRadius: '50%',
                  backgroundColor: `${nutrient.color}.main`,
                }}
              />
              <Typography variant="subtitle1">{nutrient.label}</Typography>
            </Stack>
            {trend.points.length > 0 && (
              <Typography
                variant="body2"
                color="text.secondary"
                sx={{ fontVariantNumeric: 'tabular-nums' }}
              >
                Average{' '}
                <Box
                  component="span"
                  sx={{ fontWeight: 700, color: 'text.primary' }}
                >
                  {trend.average} {nutrient.unit}
                </Box>
                {trend.hasTarget &&
                  ` / ${formatTargetRange(trend.targetRange)}`}
              </Typography>
            )}
          </Stack>
          <TrendChart
            points={trend.points}
            slots={trend.slots}
            targetRange={trend.targetRange}
            targetStep={nutrient.targetStep}
            label={nutrient.label}
            color={nutrient.color}
            formatValue={(value) => nutrient.format(value)}
            formatRange={(range) => nutrient.formatRange(range)}
          />
        </Stack>
      </CardContent>
    </Card>
  );
}
