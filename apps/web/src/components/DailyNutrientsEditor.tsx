'use client';

import type { ThemeColor } from '@/app/theme';
import { clamp, useNumericDraft } from '@/hooks/useNumericDraft';
import {
  NUTRIENT_DEFINITIONS,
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
  const definition = NUTRIENT_DEFINITIONS[nutrientKey];
  const isHidden = mode === 'hide';
  const color = nutrientKey as ThemeColor;

  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: '22px minmax(0, 1fr)',
        alignItems: 'center',
        columnGap: 0.5,
        rowGap: mode === 'target' ? 1 : 0.25,
        opacity: isHidden ? 0.45 : 1,
      }}
    >
      <MoveButton
        label={`Move ${definition.label} up`}
        disabled={!canMoveUp}
        onClick={onMoveUp}
        direction="up"
      />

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
            textDecoration: isHidden ? 'line-through' : 'none',
          }}
        >
          {`${definition.label} (${definition.unit})`}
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
              color={color}
              label={definition.label}
              step={definition.targetStep}
              target={target}
              max={definition.target.max}
              onChange={onTargetChange}
            />
          )}
          {mode === 'track' && (
            <Typography variant="body2" sx={{ fontWeight: 600 }}>
              {value}
            </Typography>
          )}
          {mode === 'hide' && (
            <Typography
              variant="caption"
              sx={{ color: 'text.disabled', fontStyle: 'italic' }}
            >
              Hidden
            </Typography>
          )}
        </Box>
      </Stack>

      <MoveButton
        label={`Move ${definition.label} down`}
        disabled={!canMoveDown}
        onClick={onMoveDown}
        direction="down"
      />

      {mode === 'target' ? (
        <NutrientProgressBar
          label={definition.label}
          current={value}
          planned={planned}
          target={target}
          unit={definition.unit}
          color={color}
        />
      ) : (
        <Box />
      )}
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
      sx={{ width: 22, height: 22, p: 0, color: 'text.secondary' }}
    >
      <Icon sx={{ fontSize: 16 }} />
    </IconButton>
  );
}

interface TargetPillProps {
  color: ThemeColor;
  label: string;
  step: number;
  target: number;
  max: number;
  onChange: (value: number) => void;
}

function TargetPill({
  color,
  label,
  step,
  target,
  max,
  onChange,
}: TargetPillProps) {
  const { text, handleChange, commit, adjust } = useNumericDraft({
    value: target,
    min: 0,
    max,
    onChange,
  });

  return (
    <Stack
      direction="row"
      sx={{
        alignItems: 'center',
        height: 32,
        boxSizing: 'border-box',
        border: 1,
        borderColor: `${color}.main`,
        borderRadius: 999,
        px: 0.25,
      }}
    >
      <IconButton
        size="small"
        aria-label={`Decrease ${label} target`}
        disabled={clamp(target - step, 0, max) === target}
        onClick={() => adjust(-step)}
        sx={{ width: 20, height: 20, p: 0, color: `${color}.main` }}
      >
        <RemoveIcon fontSize="small" />
      </IconButton>
      <InputBase
        value={text}
        onChange={(event) => handleChange(event.target.value)}
        onBlur={commit}
        slotProps={{
          input: {
            inputMode: 'numeric',
            'aria-label': `${label} target`,
            style: { textAlign: 'center' },
          },
        }}
        sx={{
          width: 34,
          typography: 'body2',
          fontWeight: 600,
          color: `${color}.main`,
        }}
      />
      <IconButton
        size="small"
        aria-label={`Increase ${label} target`}
        disabled={clamp(target + step, 0, max) === target}
        onClick={() => adjust(step)}
        sx={{ width: 20, height: 20, p: 0, color: `${color}.main` }}
      >
        <AddIcon fontSize="small" />
      </IconButton>
    </Stack>
  );
}
