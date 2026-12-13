'use client';

import type { CatalogItem } from '@branz/contracts';
import { Cancel as CancelIcon } from '@mui/icons-material';
import { Chip } from '@mui/material';
import type { AccentColor } from '@/lib/accent';
import { inlineItemLabel } from '@/lib/inline-catalog';

interface AttachedFoodChipProps {
  item: CatalogItem;
  color?: AccentColor;
  disabled?: boolean;
  onDelete: () => void;
}

export function AttachedFoodChip({
  item,
  color = 'primary',
  disabled,
  onDelete,
}: AttachedFoodChipProps) {
  return (
    <Chip
      size="small"
      color={color}
      variant="outlined"
      disabled={disabled}
      label={`${inlineItemLabel(item.name)} · ${item.calories}`}
      deleteIcon={<CancelIcon aria-label={`Remove ${item.name}`} />}
      onDelete={onDelete}
    />
  );
}
