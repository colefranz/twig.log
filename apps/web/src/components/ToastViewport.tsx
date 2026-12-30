'use client';

import { Close as CloseIcon } from '@mui/icons-material';
import { Box, IconButton, Paper, Stack } from '@mui/material';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { APP_HEADER_TOP } from '@/lib/app-header';
import { SAFE_AREA_LEFT, SAFE_AREA_RIGHT } from '@/lib/safe-area';
import { useToast, type Toast } from '@/lib/toast/toast-context';

const SWIPE_DISTANCE = 72;
const SWIPE_VELOCITY = 500;

export function ToastViewport() {
  const { toasts, dismissToast } = useToast();
  const [toast] = toasts;

  return (
    <Box
      sx={{
        position: 'fixed',
        left: 0,
        right: 0,
        top: `calc(${APP_HEADER_TOP} + 12px)`,
        pl: `calc(16px + ${SAFE_AREA_LEFT})`,
        pr: `calc(16px + ${SAFE_AREA_RIGHT})`,
        zIndex: (theme) => theme.zIndex.appBar + 1,
        display: 'flex',
        justifyContent: 'center',
        overflow: 'hidden',
        pointerEvents: 'none',
      }}
    >
      <AnimatePresence mode="wait">
        {toast && (
          <ToastCard key={toast.id} toast={toast} onDismiss={dismissToast} />
        )}
      </AnimatePresence>
    </Box>
  );
}

interface ToastCardProps {
  toast: Toast;
  onDismiss: (id: string) => void;
}

function ToastCard({ toast, onDismiss }: ToastCardProps) {
  const reduceMotion = useReducedMotion();
  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const remainingMs = useRef(toast.durationMs ?? 0);
  const isPaused = isHovered || isFocused || isDragging;

  useEffect(() => {
    if (toast.durationMs === null || isPaused) {
      return;
    }

    const startedAt = Date.now();
    const timer = window.setTimeout(
      () => onDismiss(toast.id),
      remainingMs.current,
    );

    return () => {
      window.clearTimeout(timer);
      remainingMs.current = Math.max(
        0,
        remainingMs.current - (Date.now() - startedAt),
      );
    };
  }, [isPaused, onDismiss, toast.durationMs, toast.id]);

  return (
    <motion.div
      initial={reduceMotion ? false : { y: '-100%' }}
      animate={{ y: 0 }}
      exit={
        reduceMotion
          ? undefined
          : {
              y: '-100%',
              transition: { duration: 0.24, ease: [0.4, 0, 1, 1] },
            }
      }
      transition={
        reduceMotion
          ? undefined
          : { type: 'spring', stiffness: 420, damping: 34, mass: 0.8 }
      }
      drag={reduceMotion ? false : 'x'}
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.7}
      dragDirectionLock
      onDragStart={() => setIsDragging(true)}
      onDragEnd={(_, info) => {
        setIsDragging(false);
        if (
          Math.abs(info.offset.x) >= SWIPE_DISTANCE ||
          Math.abs(info.velocity.x) >= SWIPE_VELOCITY
        ) {
          onDismiss(toast.id);
        }
      }}
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse') {
          setIsHovered(true);
        }
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === 'mouse') {
          setIsHovered(false);
        }
      }}
      onFocus={() => setIsFocused(true)}
      onBlur={() => setIsFocused(false)}
      style={{
        touchAction: 'pan-y',
        pointerEvents: 'auto',
        width: '100%',
        maxWidth: 480,
      }}
    >
      <Paper sx={{ overflow: 'hidden' }}>
        <Stack direction="row" sx={{ alignItems: 'flex-start' }}>
          <Box sx={{ flex: 1, minWidth: 0 }}>{toast.content}</Box>
          <IconButton
            size="small"
            aria-label={toast.dismissLabel}
            onClick={() => onDismiss(toast.id)}
            sx={{ mr: 1, mt: 0.75 }}
          >
            <CloseIcon fontSize="small" />
          </IconButton>
        </Stack>
      </Paper>
    </motion.div>
  );
}
