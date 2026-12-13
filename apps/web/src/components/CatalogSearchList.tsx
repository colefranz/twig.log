'use client';

import { pickNutrients, type CatalogItem } from '@branz/contracts';
import { Search as SearchIcon } from '@mui/icons-material';
import {
  InputAdornment,
  List,
  ListItemButton,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useMemo, useRef, useState } from 'react';
import { NutrientValues } from '@/components/NutrientValues';
import type { AccentColor } from '@/lib/accent';
import { sortCatalogItems } from '@/lib/catalog-sort';

interface CatalogSearchListProps {
  items: CatalogItem[];
  color: AccentColor;
  onSelect: (item: CatalogItem) => void;
}

export function CatalogSearchList({
  items,
  color,
  onSelect,
}: CatalogSearchListProps) {
  const [query, setQuery] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const normalizedQuery = query.trim().toLowerCase();
  const visibleItems = useMemo(
    () =>
      sortCatalogItems(
        items.filter(
          (item) =>
            !item.isFavorite &&
            item.name.toLowerCase().includes(normalizedQuery),
        ),
        'recent',
      ),
    [items, normalizedQuery],
  );

  return (
    <Stack spacing={1}>
      <TextField
        fullWidth
        size="small"
        color={color}
        inputRef={inputRef}
        value={query}
        autoComplete="off"
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault();
            setQuery('');
            setIsFocused(false);
            inputRef.current?.blur();
          }
        }}
        placeholder="Search catalog"
        slotProps={{
          htmlInput: { 'aria-label': 'Search catalog' },
          input: {
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon fontSize="small" />
              </InputAdornment>
            ),
          },
        }}
      />

      {isFocused &&
        (visibleItems.length > 0 ? (
          <Paper elevation={0} variant="outlined">
            <List
              dense
              disablePadding
              aria-label="Catalog search results"
              sx={{ maxHeight: 260, overflowY: 'auto' }}
            >
              {visibleItems.map((item) => (
                <ListItemButton
                  key={item.id}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => {
                    setQuery('');
                    onSelect(item);
                  }}
                  sx={{ gap: 1, alignItems: 'flex-start', py: 1 }}
                >
                  <Stack sx={{ minWidth: 0, flexGrow: 1 }}>
                    <Typography variant="body1" noWrap>
                      {item.name}
                    </Typography>
                    <Typography variant="body2" component="div">
                      <NutrientValues compact nutrients={pickNutrients(item)} />
                    </Typography>
                  </Stack>
                </ListItemButton>
              ))}
            </List>
          </Paper>
        ) : (
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ px: 1, py: 1 }}
          >
            {items.length === 0
              ? 'Log meals to build your reusable food catalog.'
              : items.some((item) => !item.isFavorite)
                ? 'No matching catalog items.'
                : 'All your catalog foods are favorites.'}
          </Typography>
        ))}
    </Stack>
  );
}
