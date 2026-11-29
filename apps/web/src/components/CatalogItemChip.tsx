'use client';

import type { CatalogItem } from '@branz/contracts';
import { Star as StarIcon } from '@mui/icons-material';
import { Box, Chip } from '@mui/material';

interface CatalogItemChipProps {
  item: CatalogItem;
  disabled?: boolean;
  highlighted?: boolean;
  onClick?: () => void;
  onDelete?: () => void;
}

export function CatalogItemChip({
  item,
  disabled,
  highlighted = false,
  onClick,
  onDelete,
}: CatalogItemChipProps) {
  return (
    <Chip
      label={
        <>
          {item.name} ·{' '}
          <Box component="span" sx={{ color: 'primary' }}>
            {item.calories}
          </Box>
        </>
      }
      icon={item.isFavorite ? <StarIcon fontSize="small" /> : undefined}
      color={highlighted ? 'primary' : 'default'}
      variant="outlined"
      clickable={Boolean(onClick)}
      disabled={disabled}
      onClick={onClick}
      onDelete={onDelete}
    />
  );
}
