'use client';

import type { MacroTotals } from '@branz/contracts';
import {
  Add as AddIcon,
  AutoAwesome as AutoAwesomeIcon,
  Remove as RemoveIcon,
} from '@mui/icons-material';
import {
  Alert,
  Box,
  Button,
  ButtonGroup,
  Chip,
  CircularProgress,
  Divider,
  IconButton,
  InputAdornment,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useState, type FormEvent } from 'react';

interface MacroFieldConfig {
  key: keyof MacroTotals;
  label: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  color: 'primary' | 'success' | 'warning';
}

const targetFields: readonly MacroFieldConfig[] = [
  {
    key: 'calories',
    label: 'Calories',
    unit: 'kcal',
    min: 800,
    max: 6000,
    step: 50,
    color: 'primary',
  },
  {
    key: 'protein',
    label: 'Protein',
    unit: 'g',
    min: 20,
    max: 500,
    step: 5,
    color: 'success',
  },
  {
    key: 'carbs',
    label: 'Carbs',
    unit: 'g',
    min: 0,
    max: 800,
    step: 5,
    color: 'warning',
  },
];

const itemFields: readonly MacroFieldConfig[] = [
  {
    key: 'calories',
    label: 'Calories',
    unit: 'kcal',
    min: 0,
    max: 6000,
    step: 1,
    color: 'primary',
  },
  {
    key: 'protein',
    label: 'Protein',
    unit: 'g',
    min: 0,
    max: 500,
    step: 1,
    color: 'success',
  },
  {
    key: 'carbs',
    label: 'Carbs',
    unit: 'g',
    min: 0,
    max: 800,
    step: 1,
    color: 'warning',
  },
];

const portionMultipliers = [
  { value: 0.5, label: '0.5x' },
  { value: 1, label: '1x' },
  { value: 1.5, label: '1.5x' },
  { value: 2, label: '2x' },
] as const;

const tapSteps = [10, 50, 100] as const;

interface MacroEditorProps {
  withScale?: boolean;
  macros: MacroTotals;
  baseline?: MacroTotals;
  prompt: string;
  promptPlaceholder: string;
  submitLabel: string;
  onMacrosChange: (macros: MacroTotals) => void;
  onPromptChange: (prompt: string) => void;
  onSubmitPrompt: () => void;
  isSubmitting?: boolean;
  rationale?: string | null;
  error?: string | null;
}

export function MacroEditor({
  withScale = false,
  macros,
  baseline,
  prompt,
  promptPlaceholder,
  submitLabel,
  onMacrosChange,
  onPromptChange,
  onSubmitPrompt,
  isSubmitting = false,
  rationale,
  error,
}: MacroEditorProps) {
  const updateField = (key: keyof MacroTotals, value: number) => {
    onMacrosChange({ ...macros, [key]: value });
  };

  const scaleFromBaseline = (multiplier: number) => {
    const source = baseline ?? macros;
    onMacrosChange({
      calories: clamp(
        source.calories * multiplier,
        itemFields[0].min,
        itemFields[0].max,
      ),
      protein: clamp(
        source.protein * multiplier,
        itemFields[1].min,
        itemFields[1].max,
      ),
      carbs: clamp(
        source.carbs * multiplier,
        itemFields[2].min,
        itemFields[2].max,
      ),
    });
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    onSubmitPrompt();
  };

  return (
    <Stack spacing={3}>
      <form onSubmit={handleSubmit}>
        <Stack spacing={1.5}>
          <TextField
            fullWidth
            multiline
            minRows={2}
            value={prompt}
            onChange={(event) => onPromptChange(event.target.value)}
            disabled={isSubmitting}
            placeholder={promptPlaceholder}
          />
          <Stack direction="row" sx={{ justifyContent: 'flex-end' }}>
            <Button
              type="submit"
              variant="outlined"
              disabled={!prompt.trim() || isSubmitting}
              startIcon={
                isSubmitting ? (
                  <CircularProgress size={16} />
                ) : (
                  <AutoAwesomeIcon />
                )
              }
            >
              {submitLabel}
            </Button>
          </Stack>
        </Stack>
      </form>

      {rationale && <Alert severity="info">{rationale}</Alert>}

      <Divider />
      <Stack spacing={1.5}>
        {withScale && (
          <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap' }}>
            {portionMultipliers.map((multiplier) => (
              <Chip
                key={multiplier.label}
                label={multiplier.label}
                variant="outlined"
                size="small"
                onClick={() => scaleFromBaseline(multiplier.value)}
              />
            ))}
          </Stack>
        )}
        <Stack divider={<Divider />} spacing={1.5}>
          {itemFields.map((field) => (
            <ItemMacroField
              key={field.key}
              field={field}
              value={macros[field.key]}
              onChange={(value) => updateField(field.key, value)}
            />
          ))}
        </Stack>
      </Stack>

      {error && <Alert severity="error">{error}</Alert>}
    </Stack>
  );
}

interface MacroFieldProps {
  field: MacroFieldConfig;
  value: number;
  onChange: (value: number) => void;
}

function ItemMacroField({ field, value, onChange }: MacroFieldProps) {
  const { text, handleChange, commit, adjust } = useNumericDraft({
    value,
    min: field.min,
    max: field.max,
    onChange,
  });

  const renderStepButton = (delta: number) => (
    <Button
      key={delta}
      color={field.color}
      onClick={() => adjust(delta)}
      disabled={clamp(value + delta, field.min, field.max) === value}
      sx={{
        flex: { xs: 1, sm: '0 0 auto' },
        minWidth: { xs: 0, sm: 44 },
        px: { xs: 0.5, sm: 1 },
      }}
    >
      {delta > 0 ? `+${delta}` : delta}
    </Button>
  );

  const negativeDeltas = [...tapSteps].reverse().map((s) => -s);
  const positiveDeltas = tapSteps.map((s) => s);

  return (
    <Stack
      direction={{ xs: 'column', sm: 'row' }}
      spacing={1}
      sx={{ alignItems: { xs: 'stretch', sm: 'center' } }}
    >
      <ButtonGroup
        size="small"
        color={field.color}
        aria-label={`Subtract from ${field.label}`}
        sx={{ display: { xs: 'none', sm: 'inline-flex' } }}
      >
        {negativeDeltas.map(renderStepButton)}
      </ButtonGroup>

      <TextField
        fullWidth
        size="small"
        color={field.color}
        label={`${field.label} (${field.unit})`}
        value={text}
        onChange={(event) => handleChange(event.target.value)}
        onBlur={commit}
        slotProps={{
          htmlInput: {
            inputMode: 'numeric',
            'aria-label': `${field.label} (${field.unit})`,
          },
        }}
        sx={{
          '& .MuiInputLabel-root': { color: `${field.color}.main` },
          '& .MuiOutlinedInput-notchedOutline': {
            borderColor: `${field.color}.main`,
          },
        }}
      />

      <ButtonGroup
        size="small"
        color={field.color}
        aria-label={`Add to ${field.label}`}
        sx={{ display: { xs: 'none', sm: 'inline-flex' } }}
      >
        {positiveDeltas.map(renderStepButton)}
      </ButtonGroup>

      <ButtonGroup
        fullWidth
        size="small"
        color={field.color}
        aria-label={`Adjust ${field.label}`}
        sx={{ display: { xs: 'flex', sm: 'none' } }}
      >
        {[...negativeDeltas, ...positiveDeltas].map(renderStepButton)}
      </ButtonGroup>
    </Stack>
  );
}

interface NumericDraftOptions {
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}

function useNumericDraft({ value, min, max, onChange }: NumericDraftOptions) {
  const [draft, setDraft] = useState<string | null>(null);
  const text = draft ?? String(value);

  const handleChange = (raw: string) => {
    if (!/^\d*$/.test(raw)) return;
    setDraft(raw);
    if (raw !== '') {
      onChange(clamp(Number(raw), min, max));
    }
  };

  const commit = () => {
    if (draft === null) return;
    if (draft !== '') {
      onChange(clamp(Number(draft), min, max));
    }
    setDraft(null);
  };

  const adjust = (delta: number) => {
    setDraft(null);
    onChange(clamp(value + delta, min, max));
  };

  return { text, handleChange, commit, adjust };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.round(value)));
}
