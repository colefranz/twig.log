'use client';

import type { MealSuggestion } from '@branz/contracts';
import {
  AutoAwesome as AutoAwesomeIcon,
  Refresh as RefreshIcon,
} from '@mui/icons-material';
import { Alert, Button, Paper, Stack, Typography } from '@mui/material';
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
}

export function MealSuggestionsPanel({
  suggestions,
  isPending,
  aiDisabledReason,
  error,
  disabled = false,
  onSuggest,
}: MealSuggestionsPanelProps) {
  const [isOpen, setIsOpen] = useState(false);
  const aiEnabled = aiDisabledReason === null;

  const handleOpen = () => {
    setIsOpen(true);
    onSuggest();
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
        subtitle="Picks that fit what you have left."
        loading={isPending}
        skeletonLines={3}
        actions={
          !isPending && !error && aiEnabled ? (
            <Button onClick={onSuggest} startIcon={<RefreshIcon />}>
              Regenerate
            </Button>
          ) : undefined
        }
      >
        {error ? (
          <Alert
            severity="error"
            action={
              <Button color="inherit" size="small" onClick={onSuggest}>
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
            {suggestions.map((item) => (
              <Paper key={item.name} variant="outlined" sx={{ p: 1.5 }}>
                <Stack spacing={0.25}>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    {item.name}
                  </Typography>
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
            ))}
          </Stack>
        )}
      </ResponsiveSheet>
    </>
  );
}
