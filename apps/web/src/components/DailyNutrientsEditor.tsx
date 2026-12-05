'use client';

import type { ThemeColor } from '@/app/theme';
import { clamp, useNumericDraft } from '@/hooks/useNumericDraft';
import {
  NUTRIENT_DEFINITIONS,
  NUTRIENT_KEYS,
  nutrientMode,
  nutrientStateForMode,
  type NutrientKey,
  type NutrientMode,
  type NutrientState,
  type NutrientStates,
  type NutrientTargets,
  type NutrientValues,
} from '@branz/contracts';
import {
  Add as AddIcon,
  Adjust as AdjustIcon,
  Remove as RemoveIcon,
  Visibility as VisibilityIcon,
  VisibilityOff as VisibilityOffIcon,
} from '@mui/icons-material';
import {
  Box,
  Chip,
  IconButton,
  InputBase,
  Stack,
  Tooltip,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import type { ReactNode } from 'react';
import { NutrientProgressBar } from '@/components/NutrientProgressBar';

const PREVIEW_INTAKE: NutrientValues = {
  calories: 1480,
  protein: 92,
  carbs: 165,
  fat: 54,
  fibre: 21,
  salt: 4,
  sugar: 38,
};

const MODES = [
  { value: 'target', label: 'Target', Icon: AdjustIcon },
  { value: 'track', label: 'Track', Icon: VisibilityIcon },
  { value: 'hide', label: 'Hide', Icon: VisibilityOffIcon },
] as const satisfies readonly {
  value: NutrientMode;
  label: string;
  Icon: typeof AdjustIcon;
}[];

interface DailyNutrientsHeaderProps {
  badge?: boolean;
  action?: ReactNode;
}

export function DailyNutrientsHeader({
  badge = false,
  action,
}: DailyNutrientsHeaderProps) {
  return (
    <Stack
      direction="row"
      sx={{ alignItems: 'center', justifyContent: 'space-between', gap: 1 }}
    >
      <Typography variant="subtitle2" color="text.secondary">
        Daily Nutrients
      </Typography>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
        {badge && (
          <Chip
            label="Live preview"
            size="small"
            variant="outlined"
            sx={{
              height: 22,
              fontSize: 11,
              color: 'text.secondary',
              borderColor: 'divider',
            }}
          />
        )}
        {action}
      </Stack>
    </Stack>
  );
}

interface DailyNutrientsEditorProps {
  targets: NutrientTargets;
  states: NutrientStates;
  values?: NutrientValues;
  plannedValues?: NutrientValues;
  onTargetChange: (key: NutrientKey, value: number) => void;
  onStateChange: (key: NutrientKey, state: NutrientState) => void;
}

export function DailyNutrientsEditor({
  targets,
  states,
  values = PREVIEW_INTAKE,
  plannedValues,
  onTargetChange,
  onStateChange,
}: DailyNutrientsEditorProps) {
  return (
    <Stack spacing={2.5}>
      {NUTRIENT_KEYS.map((key) => (
        <NutrientRow
          key={key}
          nutrientKey={key}
          target={targets[key]}
          state={states[key]}
          value={values[key]}
          planned={plannedValues?.[key]}
          onTargetChange={(value) => onTargetChange(key, value)}
          onStateChange={(state) => onStateChange(key, state)}
        />
      ))}
    </Stack>
  );
}

interface NutrientRowProps {
  nutrientKey: NutrientKey;
  target: number;
  state: NutrientState;
  value: number;
  planned?: number;
  onTargetChange: (value: number) => void;
  onStateChange: (state: NutrientState) => void;
}

function NutrientRow({
  nutrientKey,
  target,
  state,
  value,
  planned = 0,
  onTargetChange,
  onStateChange,
}: NutrientRowProps) {
  const definition = NUTRIENT_DEFINITIONS[nutrientKey];
  const mode = nutrientMode(state);
  const isHidden = mode === 'hide';
  const color = nutrientKey as ThemeColor;

  return (
    <Box sx={{ opacity: isHidden ? 0.45 : 1 }}>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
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

        <ModeSelector
          nutrientKey={nutrientKey}
          mode={mode}
          onChange={(next) => onStateChange(nutrientStateForMode(next))}
        />

        <Box
          sx={{
            display: 'flex',
            flexShrink: 0,
            justifyContent: 'flex-end',
            minWidth: 100,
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

      {mode === 'target' && (
        <Box sx={{ mt: 1 }}>
          <NutrientProgressBar
            label={definition.label}
            current={value}
            planned={planned}
            target={target}
            unit={definition.unit}
            color={color}
          />
        </Box>
      )}
    </Box>
  );
}

interface ModeSelectorProps {
  nutrientKey: NutrientKey;
  mode: NutrientMode;
  onChange: (mode: NutrientMode) => void;
}

function ModeSelector({ nutrientKey, mode, onChange }: ModeSelectorProps) {
  return (
    <ToggleButtonGroup
      exclusive
      size="small"
      value={mode}
      onChange={(_, next: NutrientMode | null) => {
        if (next) onChange(next);
      }}
      aria-label={`${NUTRIENT_DEFINITIONS[nutrientKey].label} mode`}
      sx={{
        height: 32,
        boxSizing: 'border-box',
        flexShrink: 0,
        gap: 0.25,
        p: 0.25,
        borderRadius: 999,
        backgroundColor: (theme) => alpha(theme.palette.common.white, 0.05),
        '& .MuiToggleButton-root': {
          width: 26,
          height: 26,
          minWidth: 0,
          border: 0,
          borderRadius: '999px !important',
          p: 0,
          color: 'text.secondary',
          '&:hover': {
            backgroundColor: (theme) => alpha(theme.palette.common.white, 0.06),
          },
        },
      }}
    >
      {MODES.map(({ value, label, Icon }) => (
        <ToggleButton
          key={value}
          value={value}
          aria-label={`${NUTRIENT_DEFINITIONS[nutrientKey].label} ${label}`}
          sx={{
            '&.Mui-selected': {
              backgroundColor: (theme) =>
                value === 'target'
                  ? alpha(theme.palette[nutrientKey].main, 0.2)
                  : alpha(theme.palette.common.white, 0.09),
              color:
                value === 'target' ? `${nutrientKey}.main` : 'text.primary',
              '&:hover': {
                backgroundColor: (theme) =>
                  value === 'target'
                    ? alpha(theme.palette[nutrientKey].main, 0.28)
                    : alpha(theme.palette.common.white, 0.14),
              },
            },
          }}
        >
          <Tooltip title={label}>
            <Icon sx={{ fontSize: 16 }} />
          </Tooltip>
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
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
        sx={{ p: 0.25, color: `${color}.main` }}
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
          width: 44,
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
        sx={{ p: 0.25, color: `${color}.main` }}
      >
        <AddIcon fontSize="small" />
      </IconButton>
    </Stack>
  );
}
