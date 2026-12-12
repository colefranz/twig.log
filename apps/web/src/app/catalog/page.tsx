'use client';

import { pickNutrients, type CatalogItem } from '@branz/contracts';
import {
  Close as CloseIcon,
  DeleteOutlined as DeleteOutlineIcon,
  EditOutlined as EditOutlineIcon,
  Search as SearchIcon,
  Star as StarIcon,
  StarBorder as StarBorderIcon,
} from '@mui/icons-material';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  IconButton,
  InputAdornment,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import {
  FoodEditorSheet,
  type FoodEditorValue,
} from '@/components/FoodEditorSheet';
import { NutrientValues } from '@/components/NutrientValues';
import { NutrientVisibilityProvider } from '@/components/NutrientVisibilityProvider';
import { NutritionItemRow } from '@/components/NutritionItemRow';
import { useActivePerson } from '@/hooks/useActivePerson';
import {
  CATALOG_SORTS,
  CATALOG_SORT_LABELS,
  DEFAULT_CATALOG_SORT,
  sortCatalogItems,
  type CatalogSort,
} from '@/lib/catalog-sort';
import { storageKeys } from '@/lib/storage/query-keys';
import { useStorageAdapter } from '@/lib/storage/storage-context';

export default function CatalogPage() {
  const { person } = useActivePerson();
  const storage = useStorageAdapter();
  const queryClient = useQueryClient();
  const [editingItem, setEditingItem] = useState<CatalogItem | null>(null);
  const [deletingItem, setDeletingItem] = useState<CatalogItem | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [sort, setSort] = useState<CatalogSort>(DEFAULT_CATALOG_SORT);
  const personId = person?.id;

  const catalogQuery = useQuery({
    queryKey: storageKeys.catalog(personId),
    queryFn: () => {
      if (!personId) throw new Error('No active user');
      return storage.listCatalogItems(personId);
    },
    enabled: Boolean(personId),
  });

  const favoriteMutation = useMutation({
    mutationFn: ({ id, isFavorite }: { id: string; isFavorite: boolean }) => {
      if (!personId) throw new Error('No active user');
      return storage.setCatalogFavorite(personId, id, isFavorite);
    },
    onSuccess: (updated) => {
      queryClient.setQueryData<CatalogItem[]>(
        storageKeys.catalog(personId),
        (prev) =>
          prev?.map((item) => (item.id === updated.id ? updated : item)),
      );
      void queryClient.invalidateQueries({
        queryKey: storageKeys.catalogChips(personId),
      });
    },
  });

  const updateItemMutation = useMutation({
    mutationFn: ({ id, value }: { id: string; value: FoodEditorValue }) => {
      if (!personId) throw new Error('No active user');
      return storage.updateCatalogItem(personId, id, value);
    },
    onSuccess: (updated) => {
      setEditingItem(null);
      queryClient.setQueryData<CatalogItem[]>(
        storageKeys.catalog(personId),
        (prev) =>
          prev?.map((item) => (item.id === updated.id ? updated : item)),
      );
      void queryClient.invalidateQueries({
        queryKey: storageKeys.catalogChips(personId),
      });
    },
  });

  const duplicateItemMutation = useMutation({
    mutationFn: (value: FoodEditorValue) => {
      if (!personId) throw new Error('No active user');
      return storage.createCatalogItem(personId, value);
    },
    onSuccess: () => {
      setEditingItem(null);
      void queryClient.invalidateQueries({
        queryKey: storageKeys.catalog(personId),
      });
      void queryClient.invalidateQueries({
        queryKey: storageKeys.catalogChips(personId),
      });
    },
  });

  const deleteItemMutation = useMutation({
    mutationFn: (id: string) => {
      if (!personId) throw new Error('No active user');
      return storage.deleteCatalogItem(personId, id);
    },
    onSuccess: (_, id) => {
      setDeletingItem(null);
      queryClient.setQueryData<CatalogItem[]>(
        storageKeys.catalog(personId),
        (prev) => prev?.filter((item) => item.id !== id),
      );
      void queryClient.invalidateQueries({
        queryKey: storageKeys.catalogChips(personId),
      });
    },
  });

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const visibleItems = useMemo(
    () =>
      sortCatalogItems(
        (catalogQuery.data ?? []).filter((item) =>
          item.name.toLowerCase().includes(normalizedQuery),
        ),
        sort,
      ),
    [catalogQuery.data, normalizedQuery, sort],
  );

  if (!person) {
    return null;
  }

  const errorMessage =
    catalogQuery.error?.message ??
    favoriteMutation.error?.message ??
    updateItemMutation.error?.message ??
    duplicateItemMutation.error?.message ??
    deleteItemMutation.error?.message;

  return (
    <NutrientVisibilityProvider states={person.nutrientStates}>
      <Container maxWidth="sm" sx={{ py: 4 }}>
        <Stack spacing={3}>
          <Box>
            <Typography variant="h5" sx={{ fontWeight: 600 }}>
              Food Catalog
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Here are all the foods you&apos;ve logged! Starred items stay
              pinned when sorting by most logged.
            </Typography>
          </Box>

          {errorMessage && <Alert severity="error">{errorMessage}</Alert>}

          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={1}
            sx={{ alignItems: { xs: 'stretch', sm: 'center' } }}
          >
            <TextField
              fullWidth
              size="small"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search foods"
              sx={{ flex: 1 }}
              slotProps={{
                htmlInput: { 'aria-label': 'Search catalog' },
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchIcon fontSize="small" />
                    </InputAdornment>
                  ),
                  endAdornment: searchQuery && (
                    <InputAdornment position="end">
                      <IconButton
                        size="small"
                        edge="end"
                        aria-label="Clear search"
                        onClick={() => setSearchQuery('')}
                      >
                        <CloseIcon fontSize="small" />
                      </IconButton>
                    </InputAdornment>
                  ),
                },
              }}
            />
            <TextField
              select
              size="small"
              label="Sort"
              value={sort}
              onChange={(event) => setSort(event.target.value as CatalogSort)}
              sx={{ minWidth: 172 }}
            >
              {CATALOG_SORTS.map((value) => (
                <MenuItem key={value} value={value}>
                  {CATALOG_SORT_LABELS[value]}
                </MenuItem>
              ))}
            </TextField>
          </Stack>

          {catalogQuery.isLoading ? (
            <Stack sx={{ alignItems: 'center', py: 4 }}>
              <CircularProgress />
            </Stack>
          ) : catalogQuery.data && catalogQuery.data.length > 0 ? (
            visibleItems.length > 0 ? (
              <Stack spacing={1.5}>
                {visibleItems.map((item) => (
                  <Paper key={item.id}>
                    <NutritionItemRow
                      title={item.name}
                      subtitle={
                        <NutrientValues
                          compact
                          nutrients={pickNutrients(item)}
                          suffix={`Logged ${item.logCount}x`}
                        />
                      }
                      truncateTitle
                      actions={
                        <>
                          <IconButton
                            size="small"
                            aria-label={`Edit ${item.name}`}
                            onClick={() => {
                              updateItemMutation.reset();
                              duplicateItemMutation.reset();
                              setEditingItem(item);
                            }}
                          >
                            <EditOutlineIcon />
                          </IconButton>
                          <IconButton
                            size="small"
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
                          <IconButton
                            size="small"
                            edge="end"
                            aria-label={`Delete ${item.name}`}
                            onClick={() => {
                              deleteItemMutation.reset();
                              setDeletingItem(item);
                            }}
                          >
                            <DeleteOutlineIcon />
                          </IconButton>
                        </>
                      }
                    />
                  </Paper>
                ))}
              </Stack>
            ) : (
              <Paper sx={{ p: 3, textAlign: 'center' }}>
                <Typography variant="body2" color="text.secondary">
                  No foods match “{searchQuery.trim()}”.
                </Typography>
              </Paper>
            )
          ) : (
            <Paper sx={{ p: 3, textAlign: 'center' }}>
              <Typography variant="body2" color="text.secondary">
                Log meals to build your reusable food catalog.
              </Typography>
            </Paper>
          )}
        </Stack>

        {editingItem && (
          <FoodEditorSheet
            open
            title="Edit catalog item"
            item={editingItem}
            states={person.nutrientStates}
            secondaryLabel="Save as duplicate"
            isSaving={updateItemMutation.isPending}
            isSavingSecondary={duplicateItemMutation.isPending}
            error={
              updateItemMutation.error?.message ??
              duplicateItemMutation.error?.message
            }
            onClose={() => setEditingItem(null)}
            onSave={(value) =>
              updateItemMutation.mutate({ id: editingItem.id, value })
            }
            onSaveSecondary={(value) =>
              duplicateItemMutation.mutate({
                ...value,
                name:
                  value.name.toLowerCase() === editingItem.name.toLowerCase()
                    ? `${editingItem.name} (copy)`
                    : value.name,
              })
            }
          />
        )}

        <Dialog
          open={Boolean(deletingItem)}
          onClose={() => {
            if (!deleteItemMutation.isPending) {
              setDeletingItem(null);
            }
          }}
          maxWidth="xs"
          fullWidth
        >
          <DialogTitle>Delete food</DialogTitle>
          <DialogContent>
            <DialogContentText>
              Delete &ldquo;{deletingItem?.name}&rdquo; from your catalog?
              Logged meals are kept.
            </DialogContentText>
          </DialogContent>
          <DialogActions>
            <Button
              onClick={() => setDeletingItem(null)}
              disabled={deleteItemMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              color="error"
              variant="contained"
              disabled={deleteItemMutation.isPending}
              onClick={() =>
                deletingItem && deleteItemMutation.mutate(deletingItem.id)
              }
            >
              Delete
            </Button>
          </DialogActions>
        </Dialog>
      </Container>
    </NutrientVisibilityProvider>
  );
}
