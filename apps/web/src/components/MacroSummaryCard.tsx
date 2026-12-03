'use client';

import { ThemeColor } from '@/app/theme';
import type { MacroTotals } from '@branz/contracts';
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

interface MacroSummaryCardProps {
  totals: MacroTotals;
  plannedTotals?: MacroTotals;
  targets: MacroTotals;
}

interface MacroRowProps {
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

function MacroRow({
  label,
  current,
  planned,
  target,
  unit,
  color,
}: MacroRowProps) {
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
          {` / ${target} ${unit}`}
        </Typography>
      </Stack>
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
    </Box>
  );
}

const EMPTY_TOTALS: MacroTotals = { calories: 0, protein: 0, carbs: 0 };

export function MacroSummaryCard({
  totals,
  plannedTotals = EMPTY_TOTALS,
  targets,
}: MacroSummaryCardProps) {
  return (
    <Card variant="outlined">
      <CardContent>
        <Stack spacing={2}>
          <Stack
            direction="row"
            sx={{ alignItems: 'center', justifyContent: 'space-between' }}
          >
            <Typography variant="subtitle2" color="text.secondary">
              Daily Targets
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
          <MacroRow
            label="Calories"
            current={totals.calories}
            planned={plannedTotals.calories}
            target={targets.calories}
            unit="kcal"
            color="secondary"
          />
          <MacroRow
            label="Protein"
            current={totals.protein}
            planned={plannedTotals.protein}
            target={targets.protein}
            unit="g"
            color="success"
          />
          <MacroRow
            label="Carbs"
            current={totals.carbs}
            planned={plannedTotals.carbs}
            target={targets.carbs}
            unit="g"
            color="warning"
          />
        </Stack>
      </CardContent>
    </Card>
  );
}
