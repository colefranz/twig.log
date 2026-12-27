'use client';

import dayjs from 'dayjs';
import { useSyncExternalStore } from 'react';

const emptySubscribe = () => () => {};

const getServerSnapshot = () => '';

export const getTodaySnapshot = () => dayjs().format('YYYY-MM-DD');

export function useToday(): string {
  return useSyncExternalStore(
    emptySubscribe,
    getTodaySnapshot,
    getServerSnapshot,
  );
}
