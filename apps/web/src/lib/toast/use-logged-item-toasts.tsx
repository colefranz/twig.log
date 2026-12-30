'use client';

import type { LogEntry } from '@branz/contracts';
import { useCallback } from 'react';
import { LoggedItemToastContent } from '@/components/LoggedItemToastContent';
import { useToast } from '@/lib/toast/toast-context';

export const LOGGED_ITEM_TOAST_DURATION_MS = 10_000;

export interface LoggedItemNotice {
  readonly entry: LogEntry;
  readonly rationale?: string;
}

export function useLoggedItemToasts() {
  const { showToast } = useToast();

  const notifyLoggedItems = useCallback(
    (items: readonly LoggedItemNotice[]) => {
      for (const { entry, rationale } of items) {
        const trimmedRationale = rationale?.trim();
        showToast({
          id: entry.id,
          content: (
            <LoggedItemToastContent
              entry={entry}
              {...(trimmedRationale ? { rationale: trimmedRationale } : {})}
            />
          ),
          durationMs: LOGGED_ITEM_TOAST_DURATION_MS,
          dismissLabel: `Dismiss ${entry.name}`,
        });
      }
    },
    [showToast],
  );

  return { notifyLoggedItems };
}
