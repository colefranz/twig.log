'use client';

import { Box, Card, CardContent, Chip, Stack, Typography } from '@mui/material';
import { TrendChart } from '@/components/TrendChart';
import type { NutrientTrend } from '@/lib/insights';
import { nutrientPresentation } from '@/lib/nutrient-presentation';

interface InsightsTrendCardProps {
  trend: NutrientTrend;
}

export function InsightsTrendCard({ trend }: InsightsTrendCardProps) {
  const nutrient = nutrientPresentation(trend.key);
  const percentOfTarget = trend.hasTarget
    ? Math.round((trend.average / trend.target) * 100)
    : null;

  return (
    <Card variant="outlined">
      <CardContent>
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
            <Stack sx={{ alignItems: 'flex-end', gap: 0.5 }}>
              <Typography variant="body2" color="text.secondary">
                {trend.intervalLabel}{' '}
                <Box
                  component="span"
                  sx={{ fontWeight: 700, color: 'text.primary' }}
                >
                  {trend.average} {nutrient.unit}
                </Box>
              </Typography>
              {percentOfTarget !== null && (
                <Chip
                  size="small"
                  variant="outlined"
                  label={`${percentOfTarget}% of target`}
                  color={percentOfTarget > 100 ? 'warning' : 'default'}
                />
              )}
            </Stack>
          </Stack>
          <TrendChart
            points={trend.points}
            target={trend.target}
            targetStep={nutrient.targetStep}
            label={nutrient.label}
            color={nutrient.color}
          />
        </Stack>
      </CardContent>
    </Card>
  );
}
