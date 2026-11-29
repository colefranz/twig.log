'use client';

import type { ThemeColor } from '@/app/theme';
import type { MacroTotals } from '@branz/contracts';
import { AutoAwesome as AutoAwesomeIcon } from '@mui/icons-material';
import {
  Alert,
  Button,
  ButtonGroup,
  Chip,
  CircularProgress,
  Divider,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { SubmitEventHandler, useState } from 'react';
import type { AiDisabledReason } from '@/lib/ai/useAiAvailability';

interface MacroFieldConfig {
  key: keyof MacroTotals;
  label: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  color: ThemeColor;
}

const itemFields: readonly MacroFieldConfig[] = [
  {
    key: 'calories',
    label: 'Calories',
    unit: 'kcal',
    min: 0,
    max: 6000,
    step: 1,
    color: 'secondary',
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
  { value: 0.75, label: '0.75x' },
  { value: 1, label: '1x' },
  { value: 1.5, label: '1.5x' },
  { value: 2, label: '2x' },
] as const;

const tapSteps = [10, 100] as const;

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
  showPrompt?: boolean;
  aiDisabledReason?: AiDisabledReason;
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
  showPrompt = true,
  aiDisabledReason = null,
  rationale,
  error,
}: MacroEditorProps) {
  const [isPromptEditing, setIsPromptEditing] = useState(false);
  const aiEnabled = aiDisabledReason === null;

  const updateField = (key: keyof MacroTotals, value: number) => {
    onMacrosChange({ ...macros, [key]: value });
  };

  const scaleFrom = (source: MacroTotals, multiplier: number): MacroTotals => ({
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

  const scaleFromBaseline = (multiplier: number) => {
    onMacrosChange(scaleFrom(baseline ?? macros, multiplier));
  };

  const isScaleApplied = (multiplier: number) => {
    if (!baseline) return false;
    const scaled = scaleFrom(baseline, multiplier);
    return itemFields.every((field) => macros[field.key] === scaled[field.key]);
  };

  const handleSubmit: SubmitEventHandler<HTMLFormElement> = (event) => {
    event.preventDefault();
    onSubmitPrompt();
  };

  return (
    <Stack spacing={3}>
      {showPrompt && (
        <form onSubmit={handleSubmit}>
          <Stack spacing={1.5}>
            <TextField
              fullWidth
              multiline
              minRows={2}
              maxRows={isPromptEditing ? 10 : 5}
              value={prompt}
              onChange={(event) => onPromptChange(event.target.value)}
              onFocus={() => setIsPromptEditing(true)}
              onBlur={() => setIsPromptEditing(false)}
              disabled={isSubmitting || !aiEnabled}
              placeholder={promptPlaceholder}
            />
            <Stack direction="row" sx={{ justifyContent: 'flex-end' }}>
              <Button
                type="submit"
                variant="outlined"
                disabled={!prompt.trim() || isSubmitting || !aiEnabled}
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
      )}

      {showPrompt && aiDisabledReason && (
        <Typography variant="caption" color="text.secondary">
          {aiDisabledReason === 'offline'
            ? 'AI assistance is paused while offline.'
            : 'Add a Gemini API key in Account to use AI assistance.'}
        </Typography>
      )}

      {rationale && <Alert severity="info">{rationale}</Alert>}

      {showPrompt && <Divider />}

      {withScale && (
        <Stack direction="row">
          <Typography variant="body2" sx={{ mr: 1, alignSelf: 'center' }}>
            Scale portion
          </Typography>
          <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap' }}>
            {portionMultipliers.map((multiplier) => {
              const selected = isScaleApplied(multiplier.value);
              return (
                <Chip
                  key={multiplier.label}
                  label={multiplier.label}
                  size="small"
                  color={selected ? 'primary' : 'default'}
                  variant={selected ? 'filled' : 'outlined'}
                  aria-pressed={selected}
                  onClick={() => scaleFromBaseline(multiplier.value)}
                />
              );
            })}
          </Stack>
        </Stack>
      )}
      {itemFields.map((field) => (
        <ItemMacroField
          key={field.key}
          field={field}
          value={macros[field.key]}
          onChange={(value) => updateField(field.key, value)}
        />
      ))}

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
    <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
      <ButtonGroup
        size="small"
        color={field.color}
        aria-label={`Subtract from ${field.label}`}
        sx={{ flexShrink: 0 }}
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
          minWidth: 0,
          '& .MuiInputLabel-root': { color: `${field.color}.main` },
          '& .MuiOutlinedInput-root .MuiOutlinedInput-notchedOutline': {
            borderColor: `${field.color}.main`,
          },
        }}
      />

      <ButtonGroup
        size="small"
        color={field.color}
        aria-label={`Add to ${field.label}`}
        sx={{ flexShrink: 0 }}
      >
        {positiveDeltas.map(renderStepButton)}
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
