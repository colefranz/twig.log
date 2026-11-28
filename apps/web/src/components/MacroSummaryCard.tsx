'use client';

import type { MacroTotals } from '@branz/contracts';
import { Settings as SettingsIcon } from '@mui/icons-material';
import {
  Box,
  Card,
  CardContent,
  IconButton,
  LinearProgress,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import Link from 'next/link';

interface MacroSummaryCardProps {
  totals: MacroTotals;
  targets: MacroTotals;
}

interface MacroRowProps {
  label: string;
  current: number;
  target: number;
  unit: string;
  color: 'primary' | 'success' | 'warning';
}

function MacroRow({ label, current, target, unit, color }: MacroRowProps) {
  const percentage = target > 0 ? Math.min(100, (current / target) * 100) : 0;

  return (
    <Box>
      <Stack direction="row" sx={{ justifyContent: 'space-between', mb: 0.5 }}>
        <Typography variant="body2" sx={{ fontWeight: 600 }}>
          {label}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {current} / {target} {unit}
        </Typography>
      </Stack>
      <LinearProgress
        variant="determinate"
        value={percentage}
        color={color}
        sx={{ height: 8, borderRadius: 4 }}
      />
    </Box>
  );
}

export function MacroSummaryCard({ totals, targets }: MacroSummaryCardProps) {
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
            <Tooltip title="User preferences">
              <IconButton
                component={Link}
                href="/preferences"
                size="small"
                aria-label="User preferences"
              >
                <SettingsIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          </Stack>
          <MacroRow
            label="Calories"
            current={totals.calories}
            target={targets.calories}
            unit="kcal"
            color="primary"
          />
          <MacroRow
            label="Protein"
            current={totals.protein}
            target={targets.protein}
            unit="g"
            color="success"
          />
          <MacroRow
            label="Carbs"
            current={totals.carbs}
            target={targets.carbs}
            unit="g"
            color="warning"
          />
        </Stack>
      </CardContent>
    </Card>
  );
}
