'use client';

import type { CatalogItem } from '@branz/contracts';
import { Stack, Typography } from '@mui/material';
import { CatalogItemChip } from '@/components/CatalogItemChip';

interface QuickAddChipsProps {
  items: CatalogItem[];
  stagedIds: string[];
  disabled: boolean;
  onSelect: (catalogItemId: string) => void;
}

export function QuickAddChips({
  items,
  stagedIds,
  disabled,
  onSelect,
}: QuickAddChipsProps) {
  if (items.length === 0) {
    return null;
  }

  const available = items.filter((item) => !stagedIds.includes(item.id));

  return (
    <Stack spacing={1}>
      <Typography variant="caption" color="text.secondary">
        Quick add
      </Typography>
      <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1 }}>
        {available.map((item) => (
          <CatalogItemChip
            key={item.id}
            item={item}
            disabled={disabled}
            onClick={() => onSelect(item.id)}
          />
        ))}
      </Stack>
    </Stack>
  );
}
