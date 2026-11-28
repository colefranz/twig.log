'use client';

import type { MacroTotals } from '@branz/contracts';
import { Alert, Button, Stack, TextField } from '@mui/material';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { MacroEditor, type MacroFieldConfig } from '@/components/MacroEditor';
import { ResponsiveSheet } from '@/components/ResponsiveSheet';
import { mealsApi } from '@/lib/meals-api';

export interface FoodEditorValue extends MacroTotals {
  name: string;
}

const foodMacroFields: readonly MacroFieldConfig[] = [
  {
    key: 'calories',
    label: 'Calories',
    unit: 'kcal',
    min: 0,
    max: 6000,
    step: 5,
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

interface FoodEditorSheetProps {
  open: boolean;
  title: string;
  item: FoodEditorValue;
  secondaryLabel: string;
  isSaving?: boolean;
  isSavingSecondary?: boolean;
  error?: string | null;
  onClose: () => void;
  onSave: (value: FoodEditorValue) => void;
  onSaveSecondary: (value: FoodEditorValue) => void;
}

export function FoodEditorSheet({
  open,
  title,
  item,
  secondaryLabel,
  isSaving = false,
  isSavingSecondary = false,
  error,
  onClose,
  onSave,
  onSaveSecondary,
}: FoodEditorSheetProps) {
  const [name, setName] = useState(item.name);
  const [macros, setMacros] = useState<MacroTotals>({
    calories: item.calories,
    protein: item.protein,
    carbs: item.carbs,
  });
  const [prompt, setPrompt] = useState('');
  const [rationale, setRationale] = useState<string | null>(null);

  const recalcMutation = useMutation({
    mutationFn: (description: string) =>
      mealsApi.recalculateMacros({
        item: {
          name: name.trim(),
          calories: macros.calories,
          protein: macros.protein,
          carbs: macros.carbs,
        },
        description,
      }),
    onSuccess: (res) => {
      setMacros(res.macros);
      setRationale(res.rationale);
    },
  });

  const isBusy = isSaving || isSavingSecondary || recalcMutation.isPending;
  const trimmedName = name.trim();
  const value: FoodEditorValue = { name: trimmedName, ...macros };
  const isDirty =
    trimmedName !== item.name ||
    macros.calories !== item.calories ||
    macros.protein !== item.protein ||
    macros.carbs !== item.carbs;

  const handleRecalculate = () => {
    if (!trimmedName || recalcMutation.isPending) return;
    recalcMutation.mutate(prompt.trim());
  };

  return (
    <ResponsiveSheet
      open={open}
      onClose={onClose}
      title={title}
      actions={
        <>
          <Button
            variant="outlined"
            size="small"
            disabled={!trimmedName || isBusy}
            onClick={() => onSaveSecondary(value)}
          >
            {isSavingSecondary ? 'Saving...' : secondaryLabel}
          </Button>
          <Button
            variant="contained"
            size="small"
            disabled={!isDirty || !trimmedName || isBusy}
            onClick={() => onSave(value)}
          >
            {isSaving ? 'Saving...' : 'Save'}
          </Button>
        </>
      }
    >
      <Stack spacing={2}>
        {error && <Alert severity="error">{error}</Alert>}
        <TextField
          fullWidth
          label="Name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          disabled={isBusy}
        />
        <MacroEditor
          macros={macros}
          fields={foodMacroFields}
          prompt={prompt}
          promptPlaceholder="Describe changes (portion, ingredients, preparation)..."
          submitLabel="Recalculate"
          isSubmitting={recalcMutation.isPending}
          rationale={rationale}
          error={recalcMutation.error?.message}
          onMacrosChange={setMacros}
          onPromptChange={setPrompt}
          onSubmitPrompt={handleRecalculate}
        />
      </Stack>
    </ResponsiveSheet>
  );
}
