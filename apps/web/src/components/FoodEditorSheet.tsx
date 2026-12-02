'use client';

import type { MacroTotals } from '@branz/contracts';
import { Alert, Button, Stack, TextField } from '@mui/material';
import { useMutation } from '@tanstack/react-query';
import { useState, type SubmitEventHandler } from 'react';
import { MacroEditor } from '@/components/MacroEditor';
import { ResponsiveSheet } from '@/components/ResponsiveSheet';
import { gemini } from '@/lib/ai/gemini';
import { useAiAvailability } from '@/lib/ai/useAiAvailability';

export interface FoodEditorValue extends MacroTotals {
  name: string;
}

interface FoodEditorSheetProps {
  open: boolean;
  title: string;
  item: FoodEditorValue;
  secondaryLabel?: string;
  isSaving?: boolean;
  isSavingSecondary?: boolean;
  error?: string | null;
  showAiPrompt?: boolean;
  withScale?: boolean;
  onClose: () => void;
  onSave: (value: FoodEditorValue) => void;
  onSaveSecondary?: (value: FoodEditorValue) => void;
}

export function FoodEditorSheet({
  open,
  title,
  item,
  secondaryLabel,
  isSaving = false,
  isSavingSecondary = false,
  error,
  showAiPrompt = true,
  withScale = true,
  onClose,
  onSave,
  onSaveSecondary,
}: FoodEditorSheetProps) {
  const [name, setName] = useState(item.name);
  const { reason: aiDisabledReason } = useAiAvailability();
  const [macros, setMacros] = useState<MacroTotals>({
    calories: item.calories,
    protein: item.protein,
    carbs: item.carbs,
  });
  const [prompt, setPrompt] = useState('');
  const [rationale, setRationale] = useState<string | null>(null);

  const recalcMutation = useMutation({
    mutationFn: (description: string) =>
      gemini.recalculateMacros({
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

  const handleSubmit: SubmitEventHandler<HTMLFormElement> = (event) => {
    event.preventDefault();
    if (!isDirty || !trimmedName || isBusy) return;
    onSave(value);
  };

  return (
    <ResponsiveSheet
      open={open}
      onClose={onClose}
      title={title}
      onSubmit={handleSubmit}
      actions={
        <>
          {secondaryLabel && onSaveSecondary && (
            <Button
              variant="outlined"
              size="small"
              disabled={!trimmedName || isBusy}
              onClick={() => onSaveSecondary(value)}
            >
              {isSavingSecondary ? 'Saving...' : secondaryLabel}
            </Button>
          )}
          <Button
            type="submit"
            variant="contained"
            size="small"
            disabled={!isDirty || !trimmedName || isBusy}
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
          withScale={withScale}
          macros={macros}
          baseline={
            withScale
              ? {
                  calories: item.calories,
                  protein: item.protein,
                  carbs: item.carbs,
                }
              : undefined
          }
          prompt={prompt}
          promptPlaceholder="Describe changes (portion, ingredients, preparation)..."
          submitLabel="Recalculate"
          isSubmitting={recalcMutation.isPending}
          showPrompt={showAiPrompt}
          aiDisabledReason={aiDisabledReason}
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
