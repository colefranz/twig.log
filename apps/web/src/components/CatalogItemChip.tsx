'use client';

import type { CatalogItem } from '@branz/contracts';
import { Star as StarIcon } from '@mui/icons-material';
import { Box, Chip } from '@mui/material';
import type { AccentColor } from '@/lib/accent';

interface CatalogItemChipProps {
  item: CatalogItem;
  color?: AccentColor;
  disabled?: boolean;
  onClick?: () => void;
}

export function CatalogItemChip({
  item,
  color = 'primary',
  disabled,
  onClick,
}: CatalogItemChipProps) {
  return (
    <Chip
      label={
        <>
          {item.name} ·{' '}
          <Box component="span" sx={{ color }}>
            {item.calories}
          </Box>
        </>
      }
      sx={{
        maxWidth: (theme) => `calc(50% - ${theme.spacing(1)})`,
      }}
      icon={item.isFavorite ? <StarIcon fontSize="small" /> : undefined}
      color="default"
      variant="outlined"
      clickable={Boolean(onClick)}
      disabled={disabled}
      onClick={onClick}
    />
  );
}
