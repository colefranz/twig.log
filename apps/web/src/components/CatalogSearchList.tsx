'use client';

import { pickNutrients, type CatalogItem } from '@branz/contracts';
import { Close as CloseIcon, Search as SearchIcon } from '@mui/icons-material';
import {
  IconButton,
  InputAdornment,
  List,
  ListItemButton,
  Paper,
  Stack,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { NutrientValues } from '@/components/NutrientValues';
import { useBackDismiss } from '@/hooks/useBackDismiss';
import type { AccentColor } from '@/lib/accent';
import { APP_HEADER_TOP } from '@/lib/app-header';
import { sortCatalogItems } from '@/lib/catalog-sort';

const VIEWPORT_BOTTOM_MARGIN = 16;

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
  const theme = useTheme();
  const isCompact = useMediaQuery(theme.breakpoints.down('md'));
  const [query, setQuery] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const [resultsHeight, setResultsHeight] = useState<number | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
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

  const measureResultsHeight = useCallback(() => {
    const input = inputRef.current;
    if (!input) return;
    const viewport = window.visualViewport;
    const viewportHeight = viewport?.height ?? window.innerHeight;
    const offsetTop = viewport?.offsetTop ?? 0;
    const bottom = input.getBoundingClientRect().bottom - offsetTop;
    setResultsHeight(
      Math.max(0, Math.floor(viewportHeight - bottom - VIEWPORT_BOTTOM_MARGIN)),
    );
  }, []);

  useEffect(() => {
    if (!isFocused || !isCompact) return;
    const viewport = window.visualViewport;
    measureResultsHeight();
    const frame = requestAnimationFrame(measureResultsHeight);
    viewport?.addEventListener('resize', measureResultsHeight);
    viewport?.addEventListener('scroll', measureResultsHeight);
    window.addEventListener('resize', measureResultsHeight);
    window.addEventListener('scroll', measureResultsHeight, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      viewport?.removeEventListener('resize', measureResultsHeight);
      viewport?.removeEventListener('scroll', measureResultsHeight);
      window.removeEventListener('resize', measureResultsHeight);
      window.removeEventListener('scroll', measureResultsHeight);
    };
  }, [isFocused, isCompact, measureResultsHeight]);

  const blurSearch = () => {
    setIsFocused(false);
    setResultsHeight(null);
  };

  const dismissSearch = () => {
    setQuery('');
    blurSearch();
    inputRef.current?.blur();
  };

  useBackDismiss(isFocused && isCompact, dismissSearch);

  return (
    <Stack
      ref={containerRef}
      spacing={1}
      sx={{
        scrollMarginTop: APP_HEADER_TOP,
        ...(isFocused &&
          isCompact && {
            position: 'sticky',
            top: APP_HEADER_TOP,
            zIndex: (theme) => theme.zIndex.appBar - 1,
            bgcolor: 'background.default',
            mx: -1,
            px: 1,
            pt: 1,
          }),
      }}
    >
      <TextField
        fullWidth
        size="small"
        color={color}
        inputRef={inputRef}
        value={query}
        autoComplete="off"
        onFocus={() => {
          setIsFocused(true);
          if (isCompact) {
            containerRef.current?.scrollIntoView({ block: 'start' });
          }
        }}
        onBlur={blurSearch}
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault();
            dismissSearch();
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
            endAdornment: (isFocused || query !== '') && (
              <InputAdornment position="end">
                <IconButton
                  size="small"
                  edge="end"
                  aria-label="Close search"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={dismissSearch}
                >
                  <CloseIcon fontSize="small" />
                </IconButton>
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
              sx={{
                maxHeight:
                  isCompact && resultsHeight !== null ? resultsHeight : 260,
                overflowY: 'auto',
                overscrollBehavior: 'contain',
              }}
            >
              {visibleItems.map((item) => (
                <ListItemButton
                  key={item.id}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => {
                    dismissSearch();
                    onSelect(item);
                  }}
                  sx={{ gap: 1, alignItems: 'flex-start', py: 1 }}
                >
                  <Stack sx={{ minWidth: 0, flexGrow: 1 }}>
                    <Typography variant="body1" noWrap>
                      {item.name}
                    </Typography>
                    <Typography variant="body2" component="div">
                      <NutrientValues nutrients={pickNutrients(item)} />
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
