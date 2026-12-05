'use client';

import { ThemeColor } from '@/app/theme';
import {
  MACRO_DEFINITIONS,
  MACRO_KEYS,
  emptyMacroTotals,
  isTargetMacroKey,
  type MacroTargets,
  type MacroTotals,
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

interface MacroSummaryCardProps {
  totals: MacroTotals;
  plannedTotals?: MacroTotals;
  targets: MacroTargets;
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

const EMPTY_TOTALS: MacroTotals = emptyMacroTotals();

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
          {MACRO_KEYS.map((key) => (
            <MacroRow
              key={key}
              label={MACRO_DEFINITIONS[key].label}
              current={totals[key]}
              planned={plannedTotals[key]}
              target={isTargetMacroKey(key) ? targets[key] : 0}
              unit={MACRO_DEFINITIONS[key].unit}
              color={key}
            />
          ))}
        </Stack>
      </CardContent>
    </Card>
  );
}
