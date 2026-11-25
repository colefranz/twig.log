'use client';

import {
  CircularProgress,
  InputAdornment,
  TextField,
} from '@mui/material';
import { useState, type FormEvent } from 'react';

interface QuickLogInputProps {
  isPending: boolean;
  onSubmit: (rawText: string) => Promise<unknown>;
}

export function QuickLogInput({ isPending, onSubmit }: QuickLogInputProps) {
  const [value, setValue] = useState('');

  const submit = async () => {
    const trimmed = value.trim();
    if (!trimmed || isPending) return;
    try {
      await onSubmit(trimmed);
      setValue('');
    } catch {
      // Keep input intact on error; parent displays the error alert.
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    void submit();
  };

  return (
    <form onSubmit={handleSubmit}>
      <TextField
        fullWidth
        multiline
        minRows={2}
        maxRows={6}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            void submit();
          }
        }}
        disabled={isPending}
        placeholder='Enter what you ate (e.g., "2 coffees with cream, a banana...")'
        slotProps={{
          input: {
            endAdornment: isPending ? (
              <InputAdornment position="end">
                <CircularProgress size={20} />
              </InputAdornment>
            ) : null,
          },
        }}
      />
    </form>
  );
}
