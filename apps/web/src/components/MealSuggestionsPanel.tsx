'use client';

import type { MealSuggestion } from '@branz/contracts';
import {
  AutoAwesome as AutoAwesomeIcon,
  Refresh as RefreshIcon,
} from '@mui/icons-material';
import { Alert, Button, Paper, Stack, Typography } from '@mui/material';
import { useState } from 'react';
import { ResponsiveSheet } from '@/components/ResponsiveSheet';

interface MealSuggestionsPanelProps {
  suggestions: MealSuggestion[];
  isPending: boolean;
  error?: string;
  disabled?: boolean;
  onSuggest: () => void;
  onLogSuggestion: (suggestion: MealSuggestion) => Promise<void>;
}

export function MealSuggestionsPanel({
  suggestions,
  isPending,
  error,
  disabled = false,
  onSuggest,
  onLogSuggestion,
}: MealSuggestionsPanelProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [loggingName, setLoggingName] = useState<string | null>(null);

  const handleOpen = () => {
    setIsOpen(true);
    onSuggest();
  };

  const handleLog = async (suggestion: MealSuggestion) => {
    setLoggingName(suggestion.name);
    try {
      await onLogSuggestion(suggestion);
      setIsOpen(false);
    } finally {
      setLoggingName(null);
    }
  };

  return (
    <>
      <Button
        variant="outlined"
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
                <Stack spacing={0.5}>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    {item.name}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {item.calories} kcal · {item.protein}g P · {item.carbs}g C
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {item.description}
                  </Typography>
                  <Button
                    size="small"
                    sx={{ alignSelf: 'flex-start' }}
                    disabled={loggingName !== null}
                    onClick={() => void handleLog(item)}
                  >
                    {loggingName === item.name ? 'Logging…' : 'Log This'}
                  </Button>
                </Stack>
              </Paper>
            ))}
          </Stack>
        )}
      </ResponsiveSheet>
    </>
  );
}
