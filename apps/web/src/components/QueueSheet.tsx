'use client';

import { Refresh as RefreshIcon } from '@mui/icons-material';
import { Button, Paper, Stack, Typography } from '@mui/material';
import { useSyncExternalStore } from 'react';
import { MealAttachments } from '@/components/MealAttachments';
import { ResponsiveSheet } from '@/components/ResponsiveSheet';
import { planningAccent } from '@/lib/accent';
import { inlineItemLabel } from '@/lib/inline-catalog';
import { useOfflineQueue } from '@/lib/queue/offline-queue-context';

let cachedNowMs = 0;

function subscribeNow(callback: () => void): () => void {
  cachedNowMs = Date.now();
  const timer = setInterval(() => {
    cachedNowMs = Date.now();
    callback();
  }, 1000);
  return () => clearInterval(timer);
}

function subscribeNoop(): () => void {
  return () => undefined;
}

function getNowMs(): number {
  return cachedNowMs;
}

function getServerNowMs(): number {
  return 0;
}

function useRetryCountdown(
  nextRetryAt: number | null,
  active: boolean,
): number | null {
  const nowMs = useSyncExternalStore(
    active && nextRetryAt !== null ? subscribeNow : subscribeNoop,
    getNowMs,
    getServerNowMs,
  );

  if (nextRetryAt === null) {
    return null;
  }

  return Math.max(0, Math.ceil((nextRetryAt - nowMs) / 1000));
}

interface QueueSheetProps {
  open: boolean;
  onClose: () => void;
}

export function QueueSheet({ open, onClose }: QueueSheetProps) {
  const { items, retryingIds, isOnline, nextRetryAt, retry, remove } =
    useOfflineQueue();
  const remainingSeconds = useRetryCountdown(nextRetryAt, open);
  const isRetrying = retryingIds.length > 0;

  const status = !isOnline
    ? 'You are offline. Queued entries will retry when you reconnect.'
    : items.length === 0
      ? 'Nothing queued.'
      : isRetrying
        ? 'Retrying...'
        : remainingSeconds !== null
          ? `Retrying in ${remainingSeconds}s`
          : 'Waiting to retry.';

  return (
    <ResponsiveSheet open={open} onClose={onClose} title="Queue">
      <Stack spacing={2}>
        <Typography
          variant="body2"
          color={isOnline ? 'text.secondary' : 'warning.main'}
        >
          {status}
        </Typography>

        {items.length === 0 ? null : (
          <Stack spacing={1}>
            {items.map((item) => {
              const isItemRetrying = retryingIds.includes(item.id);
              const subtitle = `${item.isPlanned ? 'Planned' : 'Log'} · ${item.date}`;
              const photos = item.images.map((image, index) => ({
                key: `${item.id}-photo-${index}`,
                src: `data:${image.mimeType};base64,${image.data}`,
                alt: `Attachment ${index + 1}`,
              }));
              const foods = item.attachedFoods.map((food, index) => ({
                key: `${item.id}-food-${index}`,
                label: `${inlineItemLabel(food.name)} · ${food.calories}`,
              }));
              const hasAttachments = photos.length > 0 || foods.length > 0;
              return (
                <Paper
                  key={item.id}
                  variant="outlined"
                  sx={{ borderRadius: '16px' }}
                >
                  <Stack spacing={1.5} sx={{ p: 2 }}>
                    <Stack spacing={1}>
                      {item.rawText.trim() !== '' ? (
                        <Typography
                          sx={{
                            fontSize: '0.95rem',
                            lineHeight: 1.5,
                            whiteSpace: 'pre-wrap',
                            overflowWrap: 'anywhere',
                          }}
                        >
                          {item.rawText}
                        </Typography>
                      ) : !hasAttachments ? (
                        <Typography variant="body2" color="text.secondary">
                          Entry
                        </Typography>
                      ) : null}
                      <MealAttachments
                        photos={photos}
                        foods={foods}
                        color={item.isPlanned ? planningAccent : 'primary'}
                      />
                    </Stack>
                    <Stack
                      direction="row"
                      spacing={1}
                      sx={{ alignItems: 'center' }}
                    >
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        sx={{ flexGrow: 1 }}
                      >
                        {subtitle}
                      </Typography>
                      <Button
                        size="small"
                        startIcon={<RefreshIcon fontSize="small" />}
                        disabled={!isOnline || isItemRetrying}
                        onClick={() => void retry(item.id)}
                      >
                        Retry
                      </Button>
                      <Button
                        size="small"
                        color="error"
                        disabled={isItemRetrying}
                        onClick={() => void remove(item.id)}
                      >
                        Remove
                      </Button>
                    </Stack>
                  </Stack>
                </Paper>
              );
            })}
          </Stack>
        )}
      </Stack>
    </ResponsiveSheet>
  );
}
