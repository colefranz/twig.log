'use client';

import type { ReactNode } from 'react';
import { Box, Stack, Typography } from '@mui/material';

export interface NutritionItemRowProps {
  title: string;
  titleAdornment?: ReactNode;
  subtitle: ReactNode;
  truncateTitle?: boolean;
  actions: ReactNode;
  onClick?: () => void;
}

export function NutritionItemRow({
  title,
  titleAdornment,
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
        flexDirection: 'column',
        gap: 0.5,
        minWidth: 0,
        px: 2,
        py: 1.5,
        cursor: onClick ? 'pointer' : undefined,
      }}
    >
      <Stack
        direction="row"
        spacing={1}
        sx={{
          alignItems: 'center',
          justifyContent: 'space-between',
          minWidth: 0,
        }}
      >
        <Typography
          variant="subtitle1"
          noWrap={truncateTitle}
          sx={{ minWidth: 0, flex: 1 }}
        >
          {title}
        </Typography>
        {titleAdornment}
      </Stack>
      <Stack
        direction="row"
        spacing={1}
        sx={{
          alignItems: 'center',
          justifyContent: 'space-between',
          minWidth: 0,
        }}
      >
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{ minWidth: 0, flex: 1 }}
        >
          {subtitle}
        </Typography>
        <Stack direction="row" sx={{ flexShrink: 0 }}>
          {actions}
        </Stack>
      </Stack>
    </Box>
  );
}
