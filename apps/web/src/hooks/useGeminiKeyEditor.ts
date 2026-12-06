'use client';

import { useState } from 'react';
import {
  clearGeminiApiKey,
  setGeminiApiKey,
  useGeminiApiKey,
} from '@/lib/ai/api-key';

export interface GeminiKeyEditor {
  readonly value: string;
  readonly hasKey: boolean;
  readonly isDirty: boolean;
  readonly isSaved: boolean;
  readonly showKey: boolean;
  setValue(value: string): void;
  toggleVisible(): void;
  save(): void;
  remove(): void;
}

export function useGeminiKeyEditor(): GeminiKeyEditor {
  const apiKey = useGeminiApiKey();
  const [draft, setDraft] = useState<string | null>(null);
  const [showKey, setShowKey] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const value = draft ?? apiKey ?? '';
  const isDirty = value.trim() !== (apiKey ?? '');

  const setValue = (next: string) => {
    setDraft(next);
    setIsSaved(false);
  };

  const toggleVisible = () => setShowKey((visible) => !visible);

  const save = () => {
    if (!value.trim()) {
      return;
    }

    setGeminiApiKey(value);
    setDraft(null);
    setIsSaved(true);
  };

  const remove = () => {
    clearGeminiApiKey();
    setDraft('');
    setIsSaved(false);
  };

  return {
    value,
    hasKey: Boolean(apiKey),
    isDirty,
    isSaved,
    showKey,
    setValue,
    toggleVisible,
    save,
    remove,
  };
}
