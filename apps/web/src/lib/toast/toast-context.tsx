'use client';

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

export const DEFAULT_TOAST_DURATION_MS = 6_000;

export interface ToastInput {
  readonly id?: string;
  readonly content: ReactNode;
  readonly durationMs?: number | null;
  readonly dismissLabel?: string;
}

export interface Toast {
  readonly id: string;
  readonly content: ReactNode;
  readonly durationMs: number | null;
  readonly dismissLabel: string;
}

interface ToastContextValue {
  readonly toasts: readonly Toast[];
  showToast: (input: ToastInput) => string;
  dismissToast: (id: string) => void;
  clearToasts: () => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(0);

  const showToast = useCallback((input: ToastInput) => {
    const id = input.id ?? `toast-${++nextId.current}`;
    const toast: Toast = {
      id,
      content: input.content,
      durationMs:
        input.durationMs === undefined
          ? DEFAULT_TOAST_DURATION_MS
          : input.durationMs,
      dismissLabel: input.dismissLabel ?? 'Dismiss',
    };

    setToasts((previous) => {
      if (previous.some((item) => item.id === id)) {
        return previous;
      }
      return [...previous, toast];
    });

    return id;
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((previous) => previous.filter((toast) => toast.id !== id));
  }, []);

  const clearToasts = useCallback(() => {
    setToasts([]);
  }, []);

  const value = useMemo<ToastContextValue>(
    () => ({ toasts, showToast, dismissToast, clearToasts }),
    [toasts, showToast, dismissToast, clearToasts],
  );

  return (
    <ToastContext.Provider value={value}>{children}</ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const value = useContext(ToastContext);
  if (!value) {
    throw new Error('useToast must be used within ToastProvider');
  }
  return value;
}
