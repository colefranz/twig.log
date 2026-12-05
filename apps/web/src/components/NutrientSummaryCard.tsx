'use client';

import { ThemeColor } from '@/app/theme';
import {
  NUTRIENT_DEFINITIONS,
  emptyNutrientValues,
  visibleNutrientKeys,
  type NutrientStates,
  type NutrientTargets,
  type NutrientValues,
} from '@branz/contracts';
import { Settings as SettingsIcon } from '@mui/icons-material';
import {
  Box,
  Card,
  CardContent,
  IconButton,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import Link from 'next/link';

interface NutrientSummaryCardProps {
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
  color: ThemeColor;
}

function percentageOf(value: number, target: number): number {
  return target > 0 ? (value / target) * 100 : 0;
}

function NutrientRow({
  label,
  current,
  planned,
  target,
  unit,
  color,
}: NutrientRowProps) {
  const hasTarget = target > 0;
  const eatenPercentage = Math.min(100, percentageOf(current, target));
  const plannedPercentage = Math.max(
    0,
    Math.min(100 - eatenPercentage, percentageOf(planned, target)),
  );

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
          {hasTarget ? ` / ${target} ${unit}` : ` ${unit}`}
        </Typography>
      </Stack>
      {hasTarget && (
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
      )}
    </Box>
  );
}

const EMPTY_TOTALS: NutrientValues = emptyNutrientValues();

export function NutrientSummaryCard({
  totals,
  plannedTotals = EMPTY_TOTALS,
  targets,
  states,
}: NutrientSummaryCardProps) {
  return (
    <Card variant="outlined">
      <CardContent>
        <Stack spacing={2}>
          <Stack
            direction="row"
            sx={{ alignItems: 'center', justifyContent: 'space-between' }}
          >
            <Typography variant="subtitle2" color="text.secondary">
              Daily Nutrients
            </Typography>
            <Tooltip title="Account">
              <IconButton
                edge="end"
                component={Link}
                href="/account"
                size="small"
                aria-label="Account"
              >
                <SettingsIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          </Stack>
          {visibleNutrientKeys(states).map((key) => (
            <NutrientRow
              key={key}
              label={NUTRIENT_DEFINITIONS[key].label}
              current={totals[key]}
              planned={plannedTotals[key]}
              target={states[key] === 'targeted' ? targets[key] : 0}
              unit={NUTRIENT_DEFINITIONS[key].unit}
              color={key}
            />
          ))}
        </Stack>
      </CardContent>
    </Card>
  );
}
