import { InputAdornment, TextField } from '@mui/material';

interface TdeeNumberFieldProps {
  readonly label: string;
  readonly value: string;
  readonly disabled?: boolean;
  readonly error?: boolean;
  readonly helperText?: string | null;
  readonly inputMode: 'numeric' | 'decimal';
  readonly maxLength: number;
  readonly suffix?: string;
  readonly onFocus?: () => void;
  readonly onBlur?: () => void;
  readonly onChange: (value: string) => void;
}

export function TdeeNumberField({
  label,
  value,
  disabled = false,
  error = false,
  helperText,
  inputMode,
  maxLength,
  suffix,
  onFocus,
  onBlur,
  onChange,
}: TdeeNumberFieldProps) {
  return (
    <TextField
      fullWidth
      label={label}
      value={value}
      disabled={disabled}
      error={error}
      helperText={helperText ?? undefined}
      slotProps={{
        htmlInput: { inputMode, maxLength },
        ...(suffix
          ? {
              input: {
                endAdornment: (
                  <InputAdornment position="end">{suffix}</InputAdornment>
                ),
              },
            }
          : {}),
      }}
      onFocus={onFocus}
      onBlur={onBlur}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}
