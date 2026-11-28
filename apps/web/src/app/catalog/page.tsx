'use client';

import type { FoodItem } from '@branz/contracts';
import {
  ArrowBack as ArrowBackIcon,
  Search as SearchIcon,
  Star as StarIcon,
  StarBorder as StarBorderIcon,
} from '@mui/icons-material';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Container,
  Divider,
  IconButton,
  InputAdornment,
  List,
  ListItem,
  ListItemText,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { useActiveUser } from '@/lib/auth';
import { mealsApi } from '@/lib/meals-api';

const PROTEIN_FILTER_THRESHOLD = 20;

type CatalogFilter = 'pinned' | 'highProtein' | 'recipes';

const CATALOG_FILTERS: { id: CatalogFilter; label: string }[] = [
  { id: 'pinned', label: 'Pinned' },
  { id: 'highProtein', label: `High protein (${PROTEIN_FILTER_THRESHOLD}g+)` },
  { id: 'recipes', label: 'Recipes' },
];

export default function CatalogPage() {
  const router = useRouter();
  const user = useActiveUser();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState<CatalogFilter[]>([]);

  useEffect(() => {
    if (user === null) {
      router.replace('/sign-in');
    }
  }, [user, router]);

  const catalogQuery = useQuery({
    queryKey: ['foodCatalog', user],
    queryFn: () => mealsApi.getFoodCatalog(),
    enabled: Boolean(user),
  });

  const recipesQuery = useQuery({
    queryKey: ['recipes', user],
    queryFn: () => mealsApi.getRecipes(),
    enabled: Boolean(user),
  });

  const favoriteMutation = useMutation({
    mutationFn: ({ id, isFavorite }: { id: string; isFavorite: boolean }) =>
      mealsApi.setFoodFavorite(id, isFavorite),
    onSuccess: (updated) => {
      queryClient.setQueryData<FoodItem[]>(['foodCatalog', user], (prev) =>
        prev?.map((item) => (item.id === updated.id ? updated : item)),
      );
      void queryClient.invalidateQueries({ queryKey: ['foodChips', user] });
    },
  });

  const visibleItems = useMemo(() => {
    const term = search.trim().toLowerCase();
    const recipeNames = new Set(
      (recipesQuery.data ?? []).map((recipe) =>
        recipe.name.trim().toLowerCase(),
      ),
    );

    return (catalogQuery.data ?? []).filter((item) => {
      if (term && !item.name.toLowerCase().includes(term)) return false;
      if (filters.includes('pinned') && !item.isFavorite) return false;
      if (
        filters.includes('highProtein') &&
        item.protein < PROTEIN_FILTER_THRESHOLD
      ) {
        return false;
      }
      if (
        filters.includes('recipes') &&
        !recipeNames.has(item.name.trim().toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [catalogQuery.data, recipesQuery.data, search, filters]);

  if (!user) {
    return null;
  }

  const toggleFilter = (id: CatalogFilter) => {
    setFilters((prev) =>
      prev.includes(id) ? prev.filter((f) => f !== id) : [...prev, id],
    );
  };

  const errorMessage =
    catalogQuery.error?.message ?? favoriteMutation.error?.message;

  return (
    <Container maxWidth="sm" sx={{ py: 4 }}>
      <Stack spacing={3}>
        <Stack
          direction="row"
          sx={{ alignItems: 'center', justifyContent: 'space-between' }}
        >
          <Button
            component={Link}
            href="/"
            size="small"
            startIcon={<ArrowBackIcon />}
          >
            Back
          </Button>
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ textTransform: 'capitalize' }}
          >
            {user}
          </Typography>
        </Stack>

        <Box>
          <Typography variant="h5" sx={{ fontWeight: 600 }}>
            Food Catalog
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Star items to pin them to your quick-add chips.
          </Typography>
        </Box>

        <Stack spacing={2}>
          <TextField
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search foods"
            size="small"
            fullWidth
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon fontSize="small" />
                  </InputAdornment>
                ),
              },
            }}
          />

          <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', gap: 1 }}>
            {CATALOG_FILTERS.map((filter) => {
              const selected = filters.includes(filter.id);
              return (
                <Chip
                  key={filter.id}
                  label={filter.label}
                  size="small"
                  color={selected ? 'primary' : 'default'}
                  variant={selected ? 'filled' : 'outlined'}
                  onClick={() => toggleFilter(filter.id)}
                />
              );
            })}
          </Stack>
        </Stack>

        {errorMessage && <Alert severity="error">{errorMessage}</Alert>}

        {catalogQuery.isLoading ? (
          <Stack sx={{ alignItems: 'center', py: 4 }}>
            <CircularProgress />
          </Stack>
        ) : (
          <Card variant="outlined">
            <CardContent>
              {visibleItems.length > 0 ? (
                <List disablePadding>
                  {visibleItems.map((item, index) => (
                    <Box key={item.id}>
                      {index > 0 && <Divider />}
                      <ListItem
                        disableGutters
                        secondaryAction={
                          <IconButton
                            edge="end"
                            aria-label={
                              item.isFavorite
                                ? `Unpin ${item.name}`
                                : `Pin ${item.name}`
                            }
                            color={item.isFavorite ? 'primary' : 'default'}
                            disabled={
                              favoriteMutation.isPending &&
                              favoriteMutation.variables.id === item.id
                            }
                            onClick={() =>
                              favoriteMutation.mutate({
                                id: item.id,
                                isFavorite: !item.isFavorite,
                              })
                            }
                          >
                            {item.isFavorite ? (
                              <StarIcon />
                            ) : (
                              <StarBorderIcon />
                            )}
                          </IconButton>
                        }
                      >
                        <ListItemText
                          primary={item.name}
                          secondary={[
                            `${item.calories} kcal · ${item.protein}g P · ${item.carbs}g C`,
                            item.logCount > 0
                              ? `Logged ${item.logCount}×`
                              : null,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        />
                      </ListItem>
                    </Box>
                  ))}
                </List>
              ) : (catalogQuery.data?.length ?? 0) > 0 ? (
                <Typography variant="body2" color="text.secondary">
                  No foods match that search or filter.
                </Typography>
              ) : (
                <Typography variant="body2" color="text.secondary">
                  Log meals to build your reusable food catalog.
                </Typography>
              )}
            </CardContent>
          </Card>
        )}
      </Stack>
    </Container>
  );
}
