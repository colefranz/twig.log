'use client';

import type { CatalogItem } from '@branz/contracts';
import { Stack, Typography } from '@mui/material';
import { CatalogItemChip } from '@/components/CatalogItemChip';

interface QuickAddChipsProps {
  items: CatalogItem[];
  disabled: boolean;
  onSelect: (item: CatalogItem) => void;
}

export function QuickAddChips({
  items,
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
            disabled={disabled}
            onClick={() => onSelect(item)}
          />
        ))}
      </Stack>
    </Stack>
  );
}
