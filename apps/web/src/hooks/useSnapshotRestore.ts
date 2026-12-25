'use client';

import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import type { StagedSnapshot } from '@/core/snapshot';
import { useSnapshot } from '@/lib/storage/storage-context';

export interface SnapshotRestoreFlow {
  readonly staged: StagedSnapshot | null;
  readonly isApplying: boolean;
  readonly error: string | null;
  readonly notice: string | null;
  stage(raw: unknown, invalidMessage: string): Promise<boolean>;
  apply(): void;
  cancel(): void;
  setError(message: string | null): void;
  setNotice(message: string | null): void;
}

export function useSnapshotRestore({
  notice: successNotice,
  onRestored,
}: {
  notice: string;
  onRestored?: () => void;
}): SnapshotRestoreFlow {
  const snapshot = useSnapshot();
  const [staged, setStaged] = useState<StagedSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const applyMutation = useMutation({
    mutationFn: (value: StagedSnapshot) => snapshot.replace(value.snapshot),
    onSuccess: () => {
      setStaged(null);
      setError(null);
      setNotice(successNotice);
      onRestored?.();
    },
    onError: (applyError) => {
      setStaged(null);
      setError(
        applyError instanceof Error ? applyError.message : 'Import failed.',
      );
    },
  });

  const stage = async (
    raw: unknown,
    invalidMessage: string,
  ): Promise<boolean> => {
    setError(null);
    setNotice(null);

    try {
      setStaged(await snapshot.stage(raw));
      return true;
    } catch {
      setStaged(null);
      setError(invalidMessage);
      return false;
    }
  };

  return {
    staged,
    isApplying: applyMutation.isPending,
    error,
    notice,
    stage,
    apply: () => {
      if (staged) {
        applyMutation.mutate(staged);
      }
    },
    cancel: () => {
      if (!applyMutation.isPending) {
        setStaged(null);
      }
    },
    setError,
    setNotice,
  };
}
