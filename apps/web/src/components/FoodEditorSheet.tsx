'use client';

import type { MacroTotals } from '@branz/contracts';
import { Alert, Button, Stack, TextField } from '@mui/material';
import { useMutation } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { useState, type SubmitEventHandler } from 'react';
import { MacroEditor } from '@/components/MacroEditor';
import { ResponsiveSheet } from '@/components/ResponsiveSheet';
import { gemini } from '@/lib/ai/gemini';
import { useAiAvailability } from '@/lib/ai/useAiAvailability';

const LOGGED_AT_FORMAT = 'YYYY-MM-DDTHH:mm';

export interface FoodEditorValue extends MacroTotals {
  name: string;
  loggedAt?: string;
}

interface FoodEditorSheetProps {
  open: boolean;
  title: string;
  item: FoodEditorValue;
  secondaryLabel?: string;
  isSaving?: boolean;
  isSavingSecondary?: boolean;
  error?: string | null;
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
  onClose,
  onSave,
  onSaveSecondary,
}: FoodEditorSheetProps) {
  const [name, setName] = useState(item.name);
  const initialLoggedAt = item.loggedAt
    ? dayjs(item.loggedAt).format(LOGGED_AT_FORMAT)
    : '';
  const [loggedAt, setLoggedAt] = useState(initialLoggedAt);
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
  const isLoggedAtValid = item.loggedAt === undefined || loggedAt !== '';
  const loggedAtIso = loggedAt ? new Date(loggedAt).toISOString() : undefined;
  const value: FoodEditorValue = {
    name: trimmedName,
    ...macros,
    ...(loggedAtIso !== undefined ? { loggedAt: loggedAtIso } : {}),
  };
  const isDirty =
    trimmedName !== item.name ||
    macros.calories !== item.calories ||
    macros.protein !== item.protein ||
    macros.carbs !== item.carbs ||
    loggedAt !== initialLoggedAt;

  const handleRecalculate = () => {
    if (!trimmedName || recalcMutation.isPending) return;
    recalcMutation.mutate(prompt.trim());
  };

  const handleSubmit: SubmitEventHandler<HTMLFormElement> = (event) => {
    event.preventDefault();
    if (!isDirty || !trimmedName || !isLoggedAtValid || isBusy) return;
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
              disabled={!trimmedName || !isLoggedAtValid || isBusy}
              onClick={() => onSaveSecondary(value)}
            >
              {isSavingSecondary ? 'Saving...' : secondaryLabel}
            </Button>
          )}
          <Button
            type="submit"
            variant="contained"
            size="small"
            disabled={!isDirty || !trimmedName || !isLoggedAtValid || isBusy}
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
        {item.loggedAt !== undefined && (
          <TextField
            fullWidth
            type="datetime-local"
            label="Logged at"
            value={loggedAt}
            onChange={(event) => setLoggedAt(event.target.value)}
            disabled={isBusy}
            slotProps={{ inputLabel: { shrink: true } }}
          />
        )}
        <MacroEditor
          withScale
          macros={macros}
          baseline={{
            calories: item.calories,
            protein: item.protein,
            carbs: item.carbs,
          }}
          prompt={prompt}
          promptPlaceholder="Describe changes (portion, ingredients, preparation)..."
          submitLabel="Recalculate"
          isSubmitting={recalcMutation.isPending}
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
