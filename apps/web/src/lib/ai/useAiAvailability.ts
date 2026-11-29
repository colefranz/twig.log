'use client';

import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { useGeminiApiKey } from './api-key';

export type AiDisabledReason = 'missing-key' | 'offline' | null;

export function useAiAvailability(): {
  enabled: boolean;
  reason: AiDisabledReason;
} {
  const apiKey = useGeminiApiKey();
  const isOnline = useOnlineStatus();

  if (!apiKey) {
    return { enabled: false, reason: 'missing-key' };
  }
  if (!isOnline) {
    return { enabled: false, reason: 'offline' };
  }
  return { enabled: true, reason: null };
}
