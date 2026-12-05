'use client';

import { AutoAwesome as AutoAwesomeIcon } from '@mui/icons-material';
import {
  Alert,
  Button,
  CircularProgress,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useState } from 'react';
import type { AiDisabledReason } from '@/lib/ai/useAiAvailability';

interface NutritionPromptProps {
  prompt: string;
  placeholder: string;
  submitLabel: string;
  onChange: (prompt: string) => void;
  onSubmit: () => void;
  isSubmitting?: boolean;
  submitDisabled?: boolean;
  aiDisabledReason?: AiDisabledReason;
  rationale?: string | null;
}

export function NutritionPrompt({
  prompt,
  placeholder,
  submitLabel,
  onChange,
  onSubmit,
  isSubmitting = false,
  submitDisabled = false,
  aiDisabledReason = null,
  rationale,
}: NutritionPromptProps) {
  const [isEditing, setIsEditing] = useState(false);
  const aiEnabled = aiDisabledReason === null;

  return (
    <Stack spacing={1.5}>
      <TextField
        fullWidth
        multiline
        minRows={2}
        maxRows={isEditing ? 10 : 5}
        value={prompt}
        onChange={(event) => onChange(event.target.value)}
        onFocus={() => setIsEditing(true)}
        onBlur={() => setIsEditing(false)}
        disabled={isSubmitting || !aiEnabled}
        placeholder={placeholder}
      />
      <Stack direction="row" sx={{ justifyContent: 'flex-end' }}>
        <Button
          size="small"
          onClick={onSubmit}
          variant="outlined"
          disabled={
            !prompt.trim() || isSubmitting || !aiEnabled || submitDisabled
          }
          startIcon={
            isSubmitting ? <CircularProgress size={16} /> : <AutoAwesomeIcon />
          }
        >
          {submitLabel}
        </Button>
      </Stack>

      {aiDisabledReason && (
        <Typography variant="caption" color="text.secondary">
          {aiDisabledReason === 'offline'
            ? 'AI assistance is paused while offline.'
            : 'Add a Gemini API key in Account to use AI assistance.'}
        </Typography>
      )}

      {rationale && <Alert severity="info">{rationale}</Alert>}
    </Stack>
  );
}
