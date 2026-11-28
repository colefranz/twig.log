'use client';

import type { MacroTotals } from '@branz/contracts';
import { AutoAwesome as AutoAwesomeIcon } from '@mui/icons-material';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Divider,
  Slider,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import type { FormEvent } from 'react';

export interface MacroFieldConfig {
  key: keyof MacroTotals;
  label: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  color: 'primary' | 'success' | 'warning';
}

export const targetMacroFields: readonly MacroFieldConfig[] = [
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

interface MacroEditorProps {
  macros: MacroTotals;
  fields?: readonly MacroFieldConfig[];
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
  macros,
  fields = targetMacroFields,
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

      <Stack spacing={2.5}>
        {fields.map((field) => (
          <Box key={field.key}>
            <Stack
              direction="row"
              sx={{ justifyContent: 'space-between', mb: 0.5 }}
            >
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                {field.label}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {macros[field.key]} {field.unit}
              </Typography>
            </Stack>
            <Slider
              value={macros[field.key]}
              min={field.min}
              max={field.max}
              step={field.step}
              color={field.color}
              valueLabelDisplay="auto"
              aria-label={field.label}
              onChange={(_, value) => {
                if (typeof value === 'number') {
                  onMacrosChange({ ...macros, [field.key]: value });
                }
              }}
            />
          </Box>
        ))}
      </Stack>

      {error && <Alert severity="error">{error}</Alert>}
    </Stack>
  );
}
