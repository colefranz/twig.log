'use client';

import type { MacroTotals } from '@acme/contracts';
import {
  Box,
  Card,
  CardContent,
  LinearProgress,
  Stack,
  Typography,
} from '@mui/material';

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
