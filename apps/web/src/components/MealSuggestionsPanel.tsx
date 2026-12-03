'use client';

import type { MealSuggestion } from '@branz/contracts';
import {
  AddCircleOutlined as AddCircleOutlinedIcon,
  AutoAwesome as AutoAwesomeIcon,
  Refresh as RefreshIcon,
} from '@mui/icons-material';
import {
  Alert,
  Button,
  Paper,
  Skeleton,
  Stack,
  Typography,
} from '@mui/material';
import { useState } from 'react';
import { MacroValues } from '@/components/MacroValues';
import { ResponsiveSheet } from '@/components/ResponsiveSheet';
import type { AiDisabledReason } from '@/lib/ai/useAiAvailability';

interface MealSuggestionsPanelProps {
  suggestions: MealSuggestion[];
  isPending: boolean;
  aiDisabledReason: AiDisabledReason;
  error?: string;
  /** Set while no date is selected. */
  disabled?: boolean;
  onSuggest: () => void;
  onAddToPlan: (suggestion: MealSuggestion) => Promise<unknown>;
}

export function MealSuggestionsPanel({
  suggestions,
  isPending,
  aiDisabledReason,
  error,
  disabled = false,
  onSuggest,
  onAddToPlan,
}: MealSuggestionsPanelProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [addingName, setAddingName] = useState<string | null>(null);
  const [addedNames, setAddedNames] = useState<string[]>([]);
  const aiEnabled = aiDisabledReason === null;

  const refreshSuggestions = () => {
    setAddedNames([]);
    onSuggest();
  };

  const handleOpen = () => {
    setIsOpen(true);
    refreshSuggestions();
  };

  const handleAddToPlan = async (suggestion: MealSuggestion) => {
    setAddingName(suggestion.name);
    try {
      await onAddToPlan(suggestion);
      setAddedNames((names) => [...names, suggestion.name]);
    } catch {
      // The tracker surfaces plan errors.
    } finally {
      setAddingName(null);
    }
  };

  return (
    <>
      <Button
        variant="contained"
        color="primary"
        startIcon={<AutoAwesomeIcon />}
        disabled={disabled || isPending || !aiEnabled}
        onClick={handleOpen}
      >
        What else should I eat today?
      </Button>

      {aiDisabledReason === 'offline' ? (
        <Typography variant="caption" color="text.secondary">
          AI suggestions are paused while offline.
        </Typography>
      ) : aiDisabledReason === 'missing-key' ? (
        <Typography variant="caption" color="text.secondary">
          Add a Gemini API key in Account to get suggestions.
        </Typography>
      ) : null}

      <ResponsiveSheet
        open={isOpen}
        onClose={() => setIsOpen(false)}
        title="What else should I eat today?"
        subtitle="Ideas to help hit your targets."
        loading={isPending}
        skeleton={<MealSuggestionSkeleton count={4} />}
        actions={
          !isPending && !error && aiEnabled ? (
            <Button onClick={refreshSuggestions} startIcon={<RefreshIcon />}>
              Regenerate
            </Button>
          ) : undefined
        }
      >
        {error ? (
          <Alert
            severity="error"
            action={
              <Button color="inherit" size="small" onClick={refreshSuggestions}>
                Retry
              </Button>
            }
          >
            {error}
          </Alert>
        ) : suggestions.length === 0 ? (
          <Typography variant="body2" color="text.secondary">
            No suggestions came back. Try again.
          </Typography>
        ) : (
          <Stack spacing={1.5}>
            {suggestions.map((item) => {
              const isAdded = addedNames.includes(item.name);
              const isAdding = addingName === item.name;
              return (
                <Paper key={item.name} variant="outlined" sx={{ p: 1.5 }}>
                  <Stack spacing={1}>
                    <Stack
                      direction="row"
                      sx={{
                        alignItems: 'flex-start',
                        justifyContent: 'space-between',
                        gap: 1,
                      }}
                    >
                      <Typography
                        variant="body2"
                        sx={{ fontWeight: 600, flexGrow: 1, minWidth: 0 }}
                      >
                        {item.name}
                      </Typography>
                      <Button
                        size="small"
                        color="info"
                        startIcon={<AddCircleOutlinedIcon />}
                        disabled={isAdded || isAdding}
                        onClick={() => void handleAddToPlan(item)}
                        sx={{ flexShrink: 0, minWidth: 0, px: 1, py: 0.25 }}
                      >
                        Add
                      </Button>
                    </Stack>
                    <Typography variant="caption" color="text.secondary">
                      <MacroValues
                        compact
                        calories={item.calories}
                        protein={item.protein}
                        carbs={item.carbs}
                      />
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {item.description}
                    </Typography>
                  </Stack>
                </Paper>
              );
            })}
          </Stack>
        )}
      </ResponsiveSheet>
    </>
  );
}

function MealSuggestionSkeleton({ count = 4 }: { count?: number }) {
  return (
    <Stack spacing={1.5} aria-busy aria-label="Loading">
      {Array.from({ length: count }, (_, index) => (
        <Paper key={index} variant="outlined" sx={{ p: 1.5 }}>
          <Stack spacing={1}>
            <Stack
              direction="row"
              sx={{
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                gap: 1,
              }}
            >
              <Skeleton variant="text" sx={{ flexGrow: 1, minWidth: 0 }} />
              <Skeleton variant="rounded" width={72} height={30} />
            </Stack>
            <Skeleton variant="text" width="45%" />
            <Skeleton variant="text" width="95%" />
          </Stack>
        </Paper>
      ))}
    </Stack>
  );
}
