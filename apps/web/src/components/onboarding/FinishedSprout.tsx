'use client';

import { Box } from '@mui/material';
import { motion, useReducedMotion } from 'motion/react';

const STEM = 'M60 106 C60 84 59 66 60 44';
const LEFT_LEAF = 'M60 74 C49 73 39 65 36 54 C48 54 57 62 60 74 Z';
const RIGHT_LEAF = 'M60 62 C68 58 75 49 77 38 C67 40 61 49 60 62 Z';
const GROUND = 'M36 108 Q60 101 84 108';

export function FinishedSprout() {
  const reduceMotion = useReducedMotion();

  return (
    <Box
      aria-hidden
      sx={{ width: 120, height: 120, color: 'primary.main', mx: 'auto' }}
    >
      <svg viewBox="0 0 120 120" width="100%" height="100%" fill="none">
        <motion.path
          d={GROUND}
          stroke="currentColor"
          strokeOpacity={0.3}
          strokeWidth={2}
          strokeLinecap="round"
          initial={reduceMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.75, duration: 0.4 }}
        />
        <motion.path
          d={STEM}
          stroke="currentColor"
          strokeWidth={4}
          strokeLinecap="round"
          initial={reduceMotion ? false : { pathLength: 0, opacity: 0 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ duration: 0.9, ease: 'easeInOut' }}
        />
        <motion.path
          d={LEFT_LEAF}
          fill="currentColor"
          initial={reduceMotion ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 0.85, y: 0 }}
          transition={{ delay: 0.5, duration: 0.45, ease: 'easeOut' }}
        />
        <motion.path
          d={RIGHT_LEAF}
          fill="currentColor"
          initial={reduceMotion ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 0.85, y: 0 }}
          transition={{ delay: 0.65, duration: 0.45, ease: 'easeOut' }}
        />
      </svg>
    </Box>
  );
}
