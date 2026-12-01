'use client';

import type { CatalogItem } from '@branz/contracts';
import { Star as StarIcon } from '@mui/icons-material';
import { List, ListItemButton, Paper, Stack, Typography } from '@mui/material';
import { alpha, type SxProps, type Theme } from '@mui/material/styles';
import { useEffect, useRef } from 'react';
import { MacroValues } from '@/components/MacroValues';

interface CatalogSuggestionListProps {
  items: CatalogItem[];
  activeIndex: number;
  onHover: (index: number) => void;
  onSelect: (item: CatalogItem) => void;
}

const popoverSx: SxProps<Theme> = {
  mt: 0.5,
  maxHeight: '60vh',
  overflowY: 'auto',
  borderColor: (theme) => alpha(theme.palette.primary.main, 0.28),
  boxShadow: (theme) => {
    const shadow = theme.palette.common.black;
    return `0 12px 32px ${alpha(shadow, 0.75)}, 0 2px 6px ${alpha(shadow, 0.5)}`;
  },
};

export function CatalogSuggestionList({
  items,
  activeIndex,
  onHover,
  onSelect,
}: CatalogSuggestionListProps) {
  const itemRefs = useRef<Array<HTMLDivElement | null>>([]);

  useEffect(() => {
    itemRefs.current[activeIndex]?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex]);

  if (items.length === 0) {
    return (
      <Paper elevation={8} sx={{ ...popoverSx, p: 2 }}>
        <Typography variant="body2" color="text.secondary">
          No matching catalog items. Only items you've logged are shown here!
        </Typography>
      </Paper>
    );
  }

  return (
    <Paper elevation={8} sx={popoverSx}>
      <List id="catalog-suggestions" role="listbox" dense disablePadding>
        {items.map((item, index) => (
          <ListItemButton
            key={item.id}
            id={`catalog-suggestion-${index}`}
            role="option"
            aria-selected={index === activeIndex}
            ref={(node: HTMLDivElement | null) => {
              itemRefs.current[index] = node;
            }}
            selected={index === activeIndex}
            onMouseDown={(event) => event.preventDefault()}
            onMouseEnter={() => onHover(index)}
            onClick={() => onSelect(item)}
            sx={{ gap: 1, alignItems: 'flex-start', py: 1 }}
          >
            {item.isFavorite && (
              <StarIcon fontSize="small" sx={{ color: 'primary.main' }} />
            )}
            <Stack sx={{ minWidth: 0, flexGrow: 1 }}>
              <Typography variant="body1" noWrap>
                {item.name}
              </Typography>
              <Typography variant="body2" component="div">
                <MacroValues
                  compact
                  calories={item.calories}
                  protein={item.protein}
                  carbs={item.carbs}
                />
              </Typography>
            </Stack>
          </ListItemButton>
        ))}
      </List>
    </Paper>
  );
}
