'use client';

import { isBackupError } from '@branz/local-first/backup';
import {
  createRestoreController,
  INITIAL_RESTORE_STATE,
  type RestoreBusyState,
  type RestoreStageOptions,
  type RestoreState,
} from '@branz/local-first/snapshot';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
} from 'react';
import type { StagedSnapshot } from '@/core/snapshot';
import { useSnapshot } from '@/lib/storage/storage-context';

const RESTORE_MESSAGES = {
  stage: 'This backup could not be read. Check the file and try again.',
  apply: 'This backup could not be restored. Please try again.',
  generic: 'Something went wrong. Please try again.',
};

function restoreErrorMessage(error: unknown, fallback: string): string {
  if (isBackupError(error) && error.message.trim().length > 0) {
    return error.message;
  }
  return fallback;
}

export interface SnapshotRestoreFlow {
  readonly staged: StagedSnapshot | null;
  readonly busy: RestoreBusyState;
  readonly isStaging: boolean;
  readonly isApplying: boolean;
  readonly error: string | null;
  readonly notice: string | null;
  readonly runStage: (
    readRaw: () => Promise<unknown>,
    options?: RestoreStageOptions,
  ) => Promise<void>;
  readonly apply: () => Promise<void>;
  readonly cancel: () => void;
  readonly reset: () => void;
}

export function useSnapshotRestore({
  notice,
  onRestored,
}: {
  notice: string;
  onRestored?: () => void;
}): SnapshotRestoreFlow {
  const snapshot = useSnapshot();
  const onRestoredRef = useRef(onRestored);
  useEffect(() => {
    onRestoredRef.current = onRestored;
  }, [onRestored]);

  const controller = useMemo(
    () =>
      createRestoreController({
        snapshot: {
          stage: (value) => snapshot.stage(value),
          apply: (staged) => snapshot.replace(staged.snapshot),
        },
        messages: { ...RESTORE_MESSAGES, success: notice },
        errorMessage: restoreErrorMessage,
      }),
    [snapshot, notice],
  );

  useEffect(() => () => controller.dispose(), [controller]);

  const subscribe = useCallback(
    (listener: () => void) => controller.subscribe(listener),
    [controller],
  );
  const getSnapshot = useCallback(
    (): RestoreState<StagedSnapshot> => controller.getState(),
    [controller],
  );
  const state = useSyncExternalStore(
    subscribe,
    getSnapshot,
    () => INITIAL_RESTORE_STATE,
  );

  const runStage = useCallback(
    (readRaw: () => Promise<unknown>, options?: RestoreStageOptions) =>
      controller.runStage(readRaw, options),
    [controller],
  );
  const apply = useCallback(async () => {
    if (await controller.apply()) {
      onRestoredRef.current?.();
    }
  }, [controller]);
  const cancel = useCallback(() => controller.reset(), [controller]);
  const reset = useCallback(() => controller.reset(), [controller]);

  return {
    staged: state.staged,
    busy: state.busy,
    isStaging: state.busy === 'staging',
    isApplying: state.busy === 'applying',
    error: state.error,
    notice: state.notice,
    runStage,
    apply,
    cancel,
    reset,
  };
}
