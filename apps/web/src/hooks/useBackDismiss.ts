'use client';

import { useEffect, useRef } from 'react';

const STATE_KEY = '__backDismiss';

let nextToken = 0;

function currentToken(): number | null {
  const state = window.history.state as Record<string, unknown> | null;
  const token = state?.[STATE_KEY];
  return typeof token === 'number' ? token : null;
}

export function useBackDismiss(active: boolean, onDismiss: () => void): void {
  const onDismissRef = useRef(onDismiss);
  const pendingRemoval = useRef<number | null>(null);

  useEffect(() => {
    onDismissRef.current = onDismiss;
  });

  useEffect(() => {
    if (!active) return;

    pendingRemoval.current = null;
    const token = ++nextToken;
    const state = window.history.state as Record<string, unknown> | null;
    window.history.pushState({ ...state, [STATE_KEY]: token }, '');

    const handlePopState = () => {
      onDismissRef.current();
    };
    window.addEventListener('popstate', handlePopState);

    return () => {
      window.removeEventListener('popstate', handlePopState);
      pendingRemoval.current = token;
      queueMicrotask(() => {
        if (pendingRemoval.current !== token) return;
        pendingRemoval.current = null;
        if (currentToken() === token) {
          window.history.back();
        }
      });
    };
  }, [active]);
}
