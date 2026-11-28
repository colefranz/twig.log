'use client';

import type { MealSuggestion } from '@branz/contracts';
import { AutoAwesome as AutoAwesomeIcon } from '@mui/icons-material';
import {
  Button,
  CircularProgress,
  Paper,
  Stack,
  Typography,
} from '@mui/material';

interface MealSuggestionsPanelProps {
  suggestions: MealSuggestion[];
  isPending: boolean;
  onSuggest: () => void;
}

export function MealSuggestionsPanel({
  suggestions,
  isPending,
  onSuggest,
}: MealSuggestionsPanelProps) {
  return (
    <Stack spacing={2}>
      <Button
        variant="outlined"
        startIcon={
          isPending ? <CircularProgress size={16} /> : <AutoAwesomeIcon />
        }
        disabled={isPending}
        onClick={onSuggest}
      >
        What else should I eat today?
      </Button>

      {suggestions.length > 0 && (
        <Paper variant="outlined" sx={{ p: 2 }}>
          <Stack spacing={1.5}>
            <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
              Suggested Meals
            </Typography>
            {suggestions.map((item) => (
              <Stack key={item.name} spacing={0.25}>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {item.name} ({item.calories} kcal · {item.protein}g P ·{' '}
                  {item.carbs}g C)
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {item.description}
                </Typography>
              </Stack>
            ))}
          </Stack>
        </Paper>
      )}
    </Stack>
  );
}
