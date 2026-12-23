'use client';

import { clamp, useNumericDraft } from '@/hooks/useNumericDraft';
import {
  groupedNutrientOrder,
  nutrientMode,
  reorderNutrient,
  type NutrientKey,
  type NutrientMode,
  type NutrientStates,
  type NutrientTargets,
  type NutrientValues,
} from '@branz/contracts';
import {
  Add as AddIcon,
  ArrowDownward as ArrowDownwardIcon,
  ArrowUpward as ArrowUpwardIcon,
  Remove as RemoveIcon,
} from '@mui/icons-material';
import {
  Box,
  Divider,
  IconButton,
  InputBase,
  Stack,
  Typography,
} from '@mui/material';
import type { ReactNode } from 'react';
import { NutrientProgressBar } from '@/components/NutrientProgressBar';
import {
  nutrientPresentation,
  type NutrientPresentation,
} from '@/core/shared/nutrient-presentation';

const DENSITY = {
  control: 24,
  pillButton: 20,
  pillIcon: 18,
  railButton: 18,
  railIcon: 14,
};

const SECTIONS = [
  {
    mode: 'target',
    label: 'Targets',
    empty: 'Move a nutrient here to set a target.',
  },
  {
    mode: 'track',
    label: 'Tracked',
    empty: 'Move a nutrient here to track it.',
  },
  {
    mode: 'hide',
    label: 'Hidden',
    empty: 'Move a nutrient here to hide it.',
  },
] as const satisfies readonly {
  mode: NutrientMode;
  label: string;
  empty: string;
}[];

interface DailyNutrientsHeaderProps {
  action?: ReactNode;
}

export function DailyNutrientsHeader({ action }: DailyNutrientsHeaderProps) {
  return (
    <Stack
      direction="row"
      sx={{ alignItems: 'center', justifyContent: 'space-between', gap: 1 }}
    >
      <Typography variant="subtitle2" color="text.secondary">
        Daily Nutrients
      </Typography>
      {action}
    </Stack>
  );
}

interface DailyNutrientsEditorProps {
  targets: NutrientTargets;
  states: NutrientStates;
  order: readonly NutrientKey[];
  values: NutrientValues;
  plannedValues?: NutrientValues;
  onTargetChange: (key: NutrientKey, value: number) => void;
  onMove: (key: NutrientKey, offset: -1 | 1) => void;
}

export function DailyNutrientsEditor({
  targets,
  states,
  order,
  values,
  plannedValues,
  onTargetChange,
  onMove,
}: DailyNutrientsEditorProps) {
  const grouped = groupedNutrientOrder(order, states);

  return (
    <Stack spacing={3}>
      {SECTIONS.map(({ mode, label, empty }) => {
        const keys = grouped.filter(
          (key) => nutrientMode(states[key]) === mode,
        );

        return (
          <Stack key={mode} spacing={2}>
            <SectionHeader label={label} />

            {keys.length === 0 ? (
              <Typography variant="caption" sx={{ color: 'text.disabled' }}>
                {empty}
              </Typography>
            ) : (
              <Stack spacing={2.5}>
                {keys.map((key) => (
                  <NutrientRow
                    key={key}
                    nutrientKey={key}
                    target={targets[key]}
                    mode={mode}
                    value={values[key]}
                    planned={plannedValues?.[key]}
                    canMoveUp={
                      reorderNutrient(grouped, states, key, -1) !== null
                    }
                    canMoveDown={
                      reorderNutrient(grouped, states, key, 1) !== null
                    }
                    onTargetChange={(value) => onTargetChange(key, value)}
                    onMoveUp={() => onMove(key, -1)}
                    onMoveDown={() => onMove(key, 1)}
                  />
                ))}
              </Stack>
            )}
          </Stack>
        );
      })}
    </Stack>
  );
}

function SectionHeader({ label }: { label: string }) {
  return (
    <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
      <Typography
        variant="caption"
        sx={{
          color: 'text.secondary',
          fontWeight: 600,
          letterSpacing: '0.08em',
          textTransform: 'uppercase',
        }}
      >
        {label}
      </Typography>
      <Divider sx={{ flex: 1 }} />
    </Stack>
  );
}

interface NutrientRowProps {
  nutrientKey: NutrientKey;
  target: number;
  mode: NutrientMode;
  value: number;
  planned?: number;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onTargetChange: (value: number) => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
}

function NutrientRow({
  nutrientKey,
  target,
  mode,
  value,
  planned = 0,
  canMoveUp,
  canMoveDown,
  onTargetChange,
  onMoveUp,
  onMoveDown,
}: NutrientRowProps) {
  const nutrient = nutrientPresentation(nutrientKey);
  const isHidden = mode === 'hide';

  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
      <Stack
        sx={{
          alignItems: 'center',
          flexShrink: 0,
          width: DENSITY.control,
          py: 0.125,
          borderRadius: 999,
          backgroundColor: 'action.hover',
        }}
      >
        <MoveButton
          label={`Move ${nutrient.label} up`}
          disabled={!canMoveUp}
          onClick={onMoveUp}
          direction="up"
        />
        <MoveButton
          label={`Move ${nutrient.label} down`}
          disabled={!canMoveDown}
          onClick={onMoveDown}
          direction="down"
        />
      </Stack>

      <Stack sx={{ flex: 1, minWidth: 0, gap: 0.5 }}>
        <Stack
          direction="row"
          spacing={1}
          sx={{ alignItems: 'center', minWidth: 0 }}
        >
          <Typography
            variant="body2"
            noWrap
            sx={{
              flex: 1,
              minWidth: 0,
              fontWeight: 600,
              color: isHidden ? 'text.disabled' : 'text.primary',
              textDecoration: isHidden ? 'line-through' : 'none',
            }}
          >
            {`${nutrient.label} (${nutrient.unit})`}
          </Typography>

          <Box
            sx={{
              display: 'flex',
              flexShrink: 0,
              justifyContent: 'flex-end',
              minWidth: 84,
            }}
          >
            {mode === 'target' && (
              <TargetPill
                nutrient={nutrient}
                target={target}
                onChange={onTargetChange}
              />
            )}
            {mode === 'track' && (
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                {value}
              </Typography>
            )}
            {mode === 'hide' && (
              <Typography variant="caption" sx={{ color: 'text.disabled' }}>
                Hidden
              </Typography>
            )}
          </Box>
        </Stack>

        {mode === 'target' && (
          <NutrientProgressBar
            nutrient={nutrient}
            current={value}
            planned={planned}
            target={target}
          />
        )}
      </Stack>
    </Box>
  );
}

interface MoveButtonProps {
  label: string;
  disabled: boolean;
  direction: 'up' | 'down';
  onClick: () => void;
}

function MoveButton({ label, disabled, direction, onClick }: MoveButtonProps) {
  const Icon = direction === 'up' ? ArrowUpwardIcon : ArrowDownwardIcon;

  return (
    <IconButton
      size="small"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      sx={{
        width: '100%',
        height: DENSITY.railButton,
        p: 0,
        color: 'text.secondary',
        '&:hover': { backgroundColor: 'transparent' },
      }}
    >
      <Icon sx={{ fontSize: DENSITY.railIcon }} />
    </IconButton>
  );
}

interface TargetPillProps {
  nutrient: NutrientPresentation;
  target: number;
  onChange: (value: number) => void;
}

function TargetPill({ nutrient, target, onChange }: TargetPillProps) {
  const { text, handleChange, commit, adjust } = useNumericDraft({
    value: target,
    min: 0,
    max: nutrient.target.max,
    onChange,
  });
  const step = nutrient.targetStep;
  const color = nutrient.color;

  return (
    <Stack
      direction="row"
      spacing={0.5}
      sx={{
        alignItems: 'center',
        height: DENSITY.control,
        boxSizing: 'border-box',
        border: 1,
        borderColor: `${color}.main`,
        borderRadius: 999,
        px: 0.5,
      }}
    >
      <IconButton
        size="small"
        aria-label={`Decrease ${nutrient.label} target`}
        disabled={clamp(target - step, 0, nutrient.target.max) === target}
        onClick={() => adjust(-step)}
        sx={{
          width: DENSITY.pillButton,
          height: DENSITY.pillButton,
          p: 0,
          color: `${color}.main`,
        }}
      >
        <RemoveIcon sx={{ fontSize: DENSITY.pillIcon }} />
      </IconButton>
      <InputBase
        value={text}
        onChange={(event) => handleChange(event.target.value)}
        onBlur={commit}
        slotProps={{
          input: {
            inputMode: 'numeric',
            'aria-label': `${nutrient.label} target`,
            style: { textAlign: 'center' },
          },
        }}
        sx={{
          width: 44,
          typography: 'body2',
          fontWeight: 600,
          color: `${color}.main`,
        }}
      />
      <IconButton
        size="small"
        aria-label={`Increase ${nutrient.label} target`}
        disabled={clamp(target + step, 0, nutrient.target.max) === target}
        onClick={() => adjust(step)}
        sx={{
          width: DENSITY.pillButton,
          height: DENSITY.pillButton,
          p: 0,
          color: `${color}.main`,
        }}
      >
        <AddIcon sx={{ fontSize: DENSITY.pillIcon }} />
      </IconButton>
    </Stack>
  );
}
