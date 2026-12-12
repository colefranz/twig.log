'use client';

import type { CatalogItem } from '@branz/contracts';
import { Cancel as CancelIcon } from '@mui/icons-material';
import { Chip } from '@mui/material';
import { inlineItemLabel } from '@/lib/inline-catalog';

interface AttachedFoodChipProps {
  item: CatalogItem;
  disabled?: boolean;
  onDelete: () => void;
}

export function AttachedFoodChip({
  item,
  disabled,
  onDelete,
}: AttachedFoodChipProps) {
  return (
    <Chip
      size="small"
      color="primary"
      variant="outlined"
      disabled={disabled}
      label={`${inlineItemLabel(item.name)} · ${item.calories}`}
      deleteIcon={<CancelIcon aria-label={`Remove ${item.name}`} />}
      onDelete={onDelete}
    />
  );
}
