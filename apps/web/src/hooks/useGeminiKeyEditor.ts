'use client';

import { useState } from 'react';
import {
  clearGeminiApiKey,
  setGeminiApiKey,
  useGeminiApiKey,
} from '@/lib/ai/api-key';
import { useStorageAdapter } from '@/lib/storage/storage-context';

export interface GeminiKeyEditor {
  readonly value: string;
  readonly hasKey: boolean;
  readonly isDirty: boolean;
  readonly isSaved: boolean;
  readonly showKey: boolean;
  readonly error: string | null;
  setValue(value: string): void;
  toggleVisible(): void;
  save(): void;
  remove(): void;
}

export function useGeminiKeyEditor(): GeminiKeyEditor {
  const storage = useStorageAdapter();
  const apiKey = useGeminiApiKey();
  const [draft, setDraft] = useState<string | null>(null);
  const [showKey, setShowKey] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const value = draft ?? apiKey ?? '';
  const isDirty = value.trim() !== (apiKey ?? '');

  const setValue = (next: string) => {
    setDraft(next);
    setIsSaved(false);
    setError(null);
  };

  const toggleVisible = () => setShowKey((visible) => !visible);

  const save = () => {
    if (!value.trim()) {
      return;
    }

    setError(null);

    void setGeminiApiKey(storage, value)
      .then(() => {
        setDraft(null);
        setIsSaved(true);
      })
      .catch(() => {
        setError('Couldn’t save the key in this browser.');
      });
  };

  const remove = () => {
    setError(null);

    void clearGeminiApiKey(storage)
      .then(() => {
        setDraft('');
        setIsSaved(false);
      })
      .catch(() => {
        setError('Couldn’t remove the key from this browser.');
      });
  };

  return {
    value,
    hasKey: Boolean(apiKey),
    isDirty,
    isSaved,
    showKey,
    error,
    setValue,
    toggleVisible,
    save,
    remove,
  };
}
