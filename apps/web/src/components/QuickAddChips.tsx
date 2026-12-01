'use client';

import type { CatalogItem } from '@branz/contracts';
import { Stack, Typography } from '@mui/material';
import { CatalogItemChip } from '@/components/CatalogItemChip';

interface QuickAddChipsProps {
  items: CatalogItem[];
  activeIds: string[];
  disabled: boolean;
  onSelect: (item: CatalogItem) => void;
}

export function QuickAddChips({
  items,
  activeIds,
  disabled,
  onSelect,
}: QuickAddChipsProps) {
  if (items.length === 0) {
    return null;
  }

  return (
    <Stack spacing={1}>
      <Typography variant="caption" color="text.secondary">
        Quick add
      </Typography>
      <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1 }}>
        {items.map((item) => (
          <CatalogItemChip
            key={item.id}
            item={item}
            disabled={disabled || activeIds.includes(item.id)}
            onClick={() => onSelect(item)}
          />
        ))}
      </Stack>
    </Stack>
  );
}
