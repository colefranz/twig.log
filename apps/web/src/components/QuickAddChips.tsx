'use client';

import type { CatalogItem } from '@branz/contracts';
import {
  MenuBook as MenuBookIcon,
  Star as StarIcon,
} from '@mui/icons-material';
import { Button, Chip, Stack, Typography } from '@mui/material';
import Link from 'next/link';

interface QuickAddChipsProps {
  items: CatalogItem[];
  pendingId?: string;
  onQuickAdd: (catalogItemId: string) => void;
}

export function QuickAddChips({
  items,
  pendingId,
  onQuickAdd,
}: QuickAddChipsProps) {
  if (items.length === 0) {
    return null;
  }

  return (
    <Stack spacing={1}>
      <Stack
        direction="row"
        sx={{ alignItems: 'center', justifyContent: 'space-between' }}
      >
        <Typography variant="caption" color="text.secondary">
          Quick add
        </Typography>
        <Button
          component={Link}
          href="/catalog"
          size="small"
          startIcon={<MenuBookIcon fontSize="small" />}
          sx={{ textTransform: 'none', py: 0 }}
        >
          Catalog
        </Button>
      </Stack>
      <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1 }}>
        {items.map((item) => (
          <Chip
            key={item.id}
            label={`${item.name} · ${item.calories}`}
            icon={item.isFavorite ? <StarIcon fontSize="small" /> : undefined}
            color={item.isFavorite ? 'primary' : 'default'}
            variant="outlined"
            clickable
            disabled={Boolean(pendingId)}
            onClick={() => onQuickAdd(item.id)}
          />
        ))}
      </Stack>
    </Stack>
  );
}
