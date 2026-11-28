'use client';

import type { ReactNode } from 'react';
import { Box, Stack, Typography } from '@mui/material';

export interface NutritionItemRowProps {
  title: string;
  subtitle: ReactNode;
  truncateTitle?: boolean;
  actions: ReactNode;
  onClick?: () => void;
}

export function NutritionItemRow({
  title,
  subtitle,
  truncateTitle = false,
  actions,
  onClick,
}: NutritionItemRowProps) {
  return (
    <Box
      onClick={onClick}
      sx={{
        display: 'flex',
        alignItems: 'center',
        flex: 1,
        gap: 1,
        minWidth: 0,
        px: 2,
        py: 1.5,
        cursor: onClick ? 'pointer' : undefined,
      }}
    >
      <Stack spacing={0.25} sx={{ flex: 1, minWidth: 0 }}>
        <Typography variant="subtitle1" noWrap={truncateTitle}>
          {title}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {subtitle}
        </Typography>
      </Stack>
      <Stack direction="row" sx={{ flexShrink: 0 }}>
        {actions}
      </Stack>
    </Box>
  );
}
