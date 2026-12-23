'use client';

import {
  nutrientMode,
  orderedNutrientKeys,
  type NutrientStates,
  type NutrientTargets,
  type NutrientValues,
  type PersonSummary,
} from '@branz/contracts';
import { Tune as TuneIcon } from '@mui/icons-material';
import { Box, IconButton, Stack, Tooltip, Typography } from '@mui/material';
import { NutrientDisplay } from '@/components/NutrientDisplay';
import { NutrientProgressBar } from '@/components/NutrientProgressBar';
import {
  nutrientPresentation,
  type NutrientPresentation,
} from '@/core/shared/nutrient-presentation';

interface NutrientSummaryProps {
  person: PersonSummary;
  totals: NutrientValues;
  plannedTotals: NutrientValues;
  targets: NutrientTargets;
  states: NutrientStates;
  onBegin(): void;
}

interface NutrientRowProps {
  nutrient: NutrientPresentation;
  current: number;
  planned: number;
  target: number;
}

function NutrientRow({ nutrient, current, planned, target }: NutrientRowProps) {
  return (
    <Box>
      <Stack direction="row" sx={{ justifyContent: 'space-between', mb: 0.5 }}>
        <Typography variant="body2" sx={{ fontWeight: 600 }}>
          {nutrient.label}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {nutrient.formatWithTarget(current, target)}
          {planned > 0 && (
            <Box component="span" sx={{ color: 'info.main' }}>
              {` (+${planned} planned)`}
            </Box>
          )}
        </Typography>
      </Stack>
      {target > 0 && (
        <NutrientProgressBar
          nutrient={nutrient}
          current={current}
          planned={planned}
          target={target}
        />
      )}
    </Box>
  );
}

export function NutrientSummary({
  person,
  totals,
  plannedTotals,
  targets,
  states,
  onBegin,
}: NutrientSummaryProps) {
  return (
    <NutrientDisplay
      action={
        <Tooltip title="Edit nutrient targets">
          <IconButton
            edge="end"
            size="small"
            aria-label="Edit nutrient targets"
            aria-pressed={false}
            onClick={onBegin}
          >
            <TuneIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      }
    >
      {orderedNutrientKeys(person.nutrientOrder, states).map((key) => (
        <NutrientRow
          key={key}
          nutrient={nutrientPresentation(key)}
          current={totals[key]}
          planned={plannedTotals[key]}
          target={nutrientMode(states[key]) === 'target' ? targets[key] : 0}
        />
      ))}
    </NutrientDisplay>
  );
}
