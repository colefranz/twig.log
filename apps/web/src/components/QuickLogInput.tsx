'use client';

import {
  CircularProgress,
  InputAdornment,
  TextField,
} from '@mui/material';
import { useState, type FormEvent } from 'react';

interface QuickLogInputProps {
  isPending: boolean;
  onSubmit: (rawText: string) => void;
}

export function QuickLogInput({ isPending, onSubmit }: QuickLogInputProps) {
  const [value, setValue] = useState('');

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = value.trim();
    if (!trimmed || isPending) return;
    setValue('');
    onSubmit(trimmed);
  };

  return (
    <form onSubmit={handleSubmit}>
      <TextField
        fullWidth
        value={value}
        onChange={(e) => setValue(e.target.value)}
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
