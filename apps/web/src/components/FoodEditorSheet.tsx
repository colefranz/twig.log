'use client';

import {
  nutrientValuesEqual,
  pickNutrients,
  visibleNutrientKeys,
  type NutrientStates,
  type NutrientValues,
} from '@branz/contracts';
import { Alert, Button, Stack, TextField } from '@mui/material';
import { useMutation } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { useState, type SubmitEventHandler } from 'react';
import { NutrientEditor } from '@/components/NutrientEditor';
import { ResponsiveSheet } from '@/components/ResponsiveSheet';
import { gemini } from '@/lib/ai/gemini';
import { useAiAvailability } from '@/lib/ai/useAiAvailability';

const LOGGED_AT_FORMAT = 'YYYY-MM-DDTHH:mm';

export interface FoodEditorValue extends NutrientValues {
  name: string;
  loggedAt?: string;
}

interface FoodEditorSheetProps {
  open: boolean;
  title: string;
  item: FoodEditorValue;
  states: NutrientStates;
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
  states,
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
  const [nutrients, setNutrients] = useState<NutrientValues>(
    pickNutrients(item),
  );
  const [prompt, setPrompt] = useState('');
  const [rationale, setRationale] = useState<string | null>(null);

  const recalcMutation = useMutation({
    mutationFn: (description: string) =>
      gemini.recalculateNutrients({
        item: {
          name: name.trim(),
          ...nutrients,
        },
        description,
      }),
    onSuccess: (res) => {
      setNutrients(res.nutrients);
      setRationale(res.rationale);
    },
  });

  const isBusy = isSaving || isSavingSecondary || recalcMutation.isPending;
  const trimmedName = name.trim();
  const isLoggedAtValid = item.loggedAt === undefined || loggedAt !== '';
  const loggedAtIso = loggedAt ? new Date(loggedAt).toISOString() : undefined;
  const value: FoodEditorValue = {
    name: trimmedName,
    ...nutrients,
    ...(loggedAtIso !== undefined ? { loggedAt: loggedAtIso } : {}),
  };
  const isDirty =
    trimmedName !== item.name ||
    !nutrientValuesEqual(nutrients, item) ||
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
        <NutrientEditor
          withScale
          nutrientKeys={visibleNutrientKeys(states)}
          nutrients={nutrients}
          baseline={pickNutrients(item)}
          prompt={prompt}
          promptPlaceholder="Describe changes (portion, ingredients, preparation)..."
          submitLabel="Recalculate"
          isSubmitting={recalcMutation.isPending}
          aiDisabledReason={aiDisabledReason}
          rationale={rationale}
          error={recalcMutation.error?.message}
          onNutrientsChange={setNutrients}
          onPromptChange={setPrompt}
          onSubmitPrompt={handleRecalculate}
        />
      </Stack>
    </ResponsiveSheet>
  );
}
