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

interface MealSuggestionsPanelProps {
  suggestions: MealSuggestion[];
  isPending: boolean;
  error?: string;
  /** Set while no date is selected. */
  disabled?: boolean;
  onSuggest: () => void;
}

export function MealSuggestionsPanel({
  suggestions,
  isPending,
  error,
  disabled = false,
  onSuggest,
}: MealSuggestionsPanelProps) {
  const [isOpen, setIsOpen] = useState(false);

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
        disabled={disabled || isPending}
        onClick={handleOpen}
      >
        What else should I eat today?
      </Button>

      <ResponsiveSheet
        open={isOpen}
        onClose={() => setIsOpen(false)}
        title="What else should I eat today?"
        subtitle="Picks that fit what you have left."
        loading={isPending}
        skeletonLines={3}
        actions={
          !isPending && !error ? (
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
