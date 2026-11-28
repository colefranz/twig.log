'use client';

import type {
  MealEntry,
  PinFoodItemInput,
  UpdateMealEntryInput,
} from '@branz/contracts';
import { StarBorder as PinIcon } from '@mui/icons-material';
import { Box, Button, Chip, Stack, TextField, Typography } from '@mui/material';
import { useState } from 'react';
import { ResponsiveSheet } from '@/components/ResponsiveSheet';

const PORTION_MULTIPLIERS = [0.5, 0.75, 1, 1.5, 2] as const;

interface MealDraft {
  name: string;
  calories: string;
  protein: string;
  carbs: string;
}

/** Parse a validated integer field, or null when the input is unusable. */
const toInt = (value: string): number | null => {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : null;
};

interface MealEntrySheetProps {
  /** The entry being inspected; `null` keeps the sheet closed. */
  entry: MealEntry | null;
  isSaving?: boolean;
  isPinning?: boolean;
  onClose: () => void;
  onSave: (entry: MealEntry, patch: UpdateMealEntryInput) => void;
  onPin: (food: PinFoodItemInput) => void;
}

export function MealEntrySheet({
  entry,
  onClose,
  ...formProps
}: MealEntrySheetProps) {
  return (
    <ResponsiveSheet
      open={Boolean(entry)}
      onClose={onClose}
      title="Edit entry"
      subtitle={entry ? `${entry.loggedDate} · logged entry` : undefined}
      maxWidth="xs"
    >
      {/* Keyed on the entry so picking another row remounts a clean draft. */}
      {entry && <EntryForm key={entry.id} entry={entry} {...formProps} />}
    </ResponsiveSheet>
  );
}

interface EntryFormProps {
  entry: MealEntry;
  isSaving?: boolean;
  isPinning?: boolean;
  onSave: (entry: MealEntry, patch: UpdateMealEntryInput) => void;
  onPin: (food: PinFoodItemInput) => void;
}

function EntryForm({
  entry,
  isSaving = false,
  isPinning = false,
  onSave,
  onPin,
}: EntryFormProps) {
  const [draft, setDraft] = useState<MealDraft>({
    name: entry.name,
    calories: String(entry.calories),
    protein: String(entry.protein),
    carbs: String(entry.carbs),
  });
  const [multiplier, setMultiplier] = useState<number>(1);

  const handleMultiplier = (value: number) => {
    setMultiplier(value);
    setDraft((prev) => ({
      ...prev,
      calories: String(Math.round(entry.calories * value)),
      protein: String(Math.round(entry.protein * value)),
      carbs: String(Math.round(entry.carbs * value)),
    }));
  };

  const calories = toInt(draft.calories);
  const protein = toInt(draft.protein);
  const carbs = toInt(draft.carbs);
  const canSubmit =
    draft.name.trim().length > 0 &&
    calories !== null &&
    protein !== null &&
    carbs !== null &&
    !isSaving;

  const currentValues = () => {
    if (calories === null || protein === null || carbs === null) return null;
    return { name: draft.name.trim(), calories, protein, carbs };
  };

  const handleSave = () => {
    const patch = currentValues();
    if (patch) onSave(entry, patch);
  };

  const handlePin = () => {
    const food = currentValues();
    if (food) onPin(food);
  };

  return (
    <Stack spacing={2} sx={{ pt: 1 }}>
      <TextField
        label="Name"
        value={draft.name}
        onChange={(event) =>
          setDraft((prev) => ({ ...prev, name: event.target.value }))
        }
        size="small"
        fullWidth
      />

      <Box>
        <Typography variant="caption" color="text.secondary">
          Portion
        </Typography>
        <Stack direction="row" spacing={1} sx={{ mt: 0.5, flexWrap: 'wrap' }}>
          {PORTION_MULTIPLIERS.map((value) => (
            <Chip
              key={value}
              label={`${value}×`}
              size="small"
              color={multiplier === value ? 'primary' : 'default'}
              variant={multiplier === value ? 'filled' : 'outlined'}
              onClick={() => handleMultiplier(value)}
            />
          ))}
        </Stack>
      </Box>

      <Stack direction="row" spacing={1.5}>
        <TextField
          label="Calories"
          value={draft.calories}
          onChange={(event) =>
            setDraft((prev) => ({ ...prev, calories: event.target.value }))
          }
          type="number"
          size="small"
          slotProps={{ htmlInput: { min: 0, step: 1 } }}
          fullWidth
        />
        <TextField
          label="Protein (g)"
          value={draft.protein}
          onChange={(event) =>
            setDraft((prev) => ({ ...prev, protein: event.target.value }))
          }
          type="number"
          size="small"
          slotProps={{ htmlInput: { min: 0, step: 1 } }}
          fullWidth
        />
        <TextField
          label="Carbs (g)"
          value={draft.carbs}
          onChange={(event) =>
            setDraft((prev) => ({ ...prev, carbs: event.target.value }))
          }
          type="number"
          size="small"
          slotProps={{ htmlInput: { min: 0, step: 1 } }}
          fullWidth
        />
      </Stack>

      <Typography variant="caption" color="text.secondary">
        Pin keeps this dish one tap away in the quick-add chips.
      </Typography>

      <Stack
        direction="row"
        spacing={1}
        sx={{
          justifyContent: 'flex-end',
          borderTop: 1,
          borderColor: 'divider',
          pt: 1.5,
        }}
      >
        <Button
          startIcon={<PinIcon />}
          disabled={!canSubmit || isPinning}
          onClick={handlePin}
        >
          {isPinning ? 'Pinning…' : 'Pin'}
        </Button>
        <Button variant="contained" disabled={!canSubmit} onClick={handleSave}>
          {isSaving ? 'Saving…' : 'Save'}
        </Button>
      </Stack>
    </Stack>
  );
}
