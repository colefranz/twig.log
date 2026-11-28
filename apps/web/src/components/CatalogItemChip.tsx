'use client';

import type { CatalogItem } from '@branz/contracts';
import { Star as StarIcon } from '@mui/icons-material';
import { Chip } from '@mui/material';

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
      label={`${item.name} · ${item.calories}`}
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
