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
        {available.map((item) => (
          <Chip
            key={item.id}
            label={`${item.name} · ${item.calories}`}
            icon={item.isFavorite ? <StarIcon fontSize="small" /> : undefined}
            variant="outlined"
            clickable
            disabled={disabled}
            onClick={() => onSelect(item.id)}
          />
        ))}
      </Stack>
    </Stack>
  );
}
