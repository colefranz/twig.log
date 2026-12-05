import { useState } from 'react';

interface NumericDraftOptions {
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.round(value)));
}

export function useNumericDraft({
  value,
  min,
  max,
  onChange,
}: NumericDraftOptions) {
  const [draft, setDraft] = useState<string | null>(null);
  const text = draft ?? String(value);

  const handleChange = (raw: string) => {
    if (!/^\d*$/.test(raw)) return;
    setDraft(raw);
    if (raw !== '') {
      onChange(clamp(Number(raw), min, max));
    }
  };

  const commit = () => {
    if (draft === null) return;
    if (draft !== '') {
      onChange(clamp(Number(draft), min, max));
    }
    setDraft(null);
  };

  const adjust = (delta: number) => {
    setDraft(null);
    onChange(clamp(value + delta, min, max));
  };

  return { text, handleChange, commit, adjust };
}
