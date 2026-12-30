'use client';

import {
  nutrientMode,
  orderedNutrientKeys,
  targetRange,
  type NutrientStates,
  type NutrientTargets,
  type NutrientValues,
  type PersonSummary,
  type TargetRange,
} from '@branz/contracts';
import { Tune as TuneIcon } from '@mui/icons-material';
import {
  Box,
  Chip,
  IconButton,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { NutrientDisplay } from '@/components/NutrientDisplay';
import { NutrientProgressBar } from '@/components/NutrientProgressBar';
import {
  nutrientPresentation,
  type NutrientPresentation,
} from '@/core/shared/nutrient-presentation';
import {
  pickTdeeTargets,
  targetStatus,
  targetStatusLabel,
} from '@/lib/target-status';

interface NutrientSummaryProps {
  person: PersonSummary;
  totals: NutrientValues;
  plannedTotals: NutrientValues;
  targets: NutrientTargets;
  states: NutrientStates;
}

interface NutrientRowProps {
  nutrient: NutrientPresentation;
  current: number;
  planned: number;
  target: number;
}

function NutrientRow({ nutrient, current, planned, target }: NutrientRowProps) {
  const range = targetRange(nutrient.key, target);
  const targeted = target > 0;
  const anchorRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) {
      return;
    }

    const handlePointerDown = (event: PointerEvent) => {
      if (!anchorRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const header = (
    <Stack direction="row" spacing={1} sx={{ alignItems: 'baseline', mb: 0.5 }}>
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
  );

  return (
    <Box
      ref={targeted ? anchorRef : undefined}
      tabIndex={targeted ? 0 : undefined}
      onClick={targeted ? () => setOpen(true) : undefined}
      onFocus={targeted ? () => setOpen(true) : undefined}
      onBlur={targeted ? () => setOpen(false) : undefined}
      onPointerEnter={
        targeted
          ? (event) => {
              if (event.pointerType === 'mouse') {
                setOpen(true);
              }
            }
          : undefined
      }
      onPointerLeave={
        targeted
          ? (event) => {
              if (event.pointerType === 'mouse') {
                setOpen(false);
              }
            }
          : undefined
      }
      sx={
        targeted
          ? {
              position: 'relative',
              '&::before': {
                content: '""',
                position: 'absolute',
                inset: '-10px',
                border: 3,
                borderColor: (theme) =>
                  open ? theme.palette.divider : 'transparent',
                borderRadius: 1,
                pointerEvents: 'none',
                transition: 'border-color 120ms',
              },
              '&:focus-visible': {
                outline: '2px solid',
                outlineColor: 'primary.main',
                outlineOffset: 2,
              },
            }
          : undefined
      }
    >
      {targeted ? (
        <Tooltip
          disableFocusListener
          disableHoverListener
          disableInteractive
          disableTouchListener
          open={open}
          placement="top-end"
          title={
            <NutrientTargetDetails
              nutrient={nutrient}
              target={target}
              range={range}
            />
          }
          slotProps={{
            tooltip: {
              sx: {
                bgcolor: 'background.paper',
                color: 'text.primary',
                border: 1,
                borderColor: 'divider',
                boxShadow: 6,
                px: 1.5,
                py: 1.25,
              },
            },
          }}
        >
          {header}
        </Tooltip>
      ) : (
        header
      )}
      {targeted && (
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

interface NutrientTargetDetailsProps {
  readonly nutrient: NutrientPresentation;
  readonly target: number;
  readonly range: TargetRange;
}

function NutrientTargetDetails({
  nutrient,
  target,
  range,
}: NutrientTargetDetailsProps) {
  return (
    <Stack spacing={0.75} sx={{ minWidth: 148 }}>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
        <Box
          sx={{
            width: 8,
            height: 8,
            borderRadius: '50%',
            bgcolor: `${nutrient.color}.main`,
            flexShrink: 0,
          }}
        />
        <Typography
          variant="caption"
          sx={{
            fontWeight: 700,
            letterSpacing: '0.06em',
            textTransform: 'uppercase',
            color: 'text.secondary',
          }}
        >
          {nutrient.label}
        </Typography>
      </Stack>
      <Stack spacing={0.25}>
        <TooltipValueRow label="Target" value={`${target} ${nutrient.unit}`} />
        <TooltipValueRow label="Range" value={nutrient.formatRange(range)} />
      </Stack>
    </Stack>
  );
}

function TooltipValueRow({
  label,
  value,
}: {
  readonly label: string;
  readonly value: string;
}) {
  return (
    <Stack direction="row" sx={{ justifyContent: 'space-between', gap: 3 }}>
      <Typography variant="body2" color="text.secondary">
        {label}
      </Typography>
      <Typography
        variant="body2"
        sx={{
          color: 'text.primary',
          fontWeight: 600,
        }}
      >
        {value}
      </Typography>
    </Stack>
  );
}

export function NutrientSummary({
  person,
  totals,
  plannedTotals,
  targets,
  states,
}: NutrientSummaryProps) {
  const statusLabel = targetStatusLabel(
    targetStatus(
      pickTdeeTargets(targets),
      person.tdeeProfile,
      person.targetMeta,
    ),
  );

  return (
    <NutrientDisplay
      action={
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          {statusLabel && (
            <Chip size="small" variant="outlined" label={statusLabel} />
          )}
          <Tooltip title="Edit nutrient targets">
            <IconButton
              component={Link}
              href="/targets"
              edge="end"
              size="small"
              aria-label="Edit nutrient targets"
            >
              <TuneIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Stack>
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
