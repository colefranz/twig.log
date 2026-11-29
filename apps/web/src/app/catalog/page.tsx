'use client';

import type { CatalogItem } from '@branz/contracts';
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
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  FoodEditorSheet,
  type FoodEditorValue,
} from '@/components/FoodEditorSheet';
import { MacroValues } from '@/components/MacroValues';
import { NutritionItemRow } from '@/components/NutritionItemRow';
import { useActiveUser } from '@/lib/auth';
import { mealsApi } from '@/lib/meals-api';

export default function CatalogPage() {
  const router = useRouter();
  const user = useActiveUser();
  const queryClient = useQueryClient();
  const [editingItem, setEditingItem] = useState<CatalogItem | null>(null);
  const [deletingItem, setDeletingItem] = useState<CatalogItem | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (user === null) {
      router.replace('/sign-in');
    }
  }, [user, router]);

  const catalogQuery = useQuery({
    queryKey: ['catalog', user],
    queryFn: () => mealsApi.getCatalog(),
    enabled: Boolean(user),
  });

  const favoriteMutation = useMutation({
    mutationFn: ({ id, isFavorite }: { id: string; isFavorite: boolean }) =>
      mealsApi.setCatalogFavorite(id, isFavorite),
    onSuccess: (updated) => {
      queryClient.setQueryData<CatalogItem[]>(['catalog', user], (prev) =>
        prev?.map((item) => (item.id === updated.id ? updated : item)),
      );
      void queryClient.invalidateQueries({ queryKey: ['catalogChips', user] });
    },
  });

  const updateItemMutation = useMutation({
    mutationFn: ({ id, value }: { id: string; value: FoodEditorValue }) =>
      mealsApi.updateCatalogItem(id, value),
    onSuccess: (updated) => {
      setEditingItem(null);
      queryClient.setQueryData<CatalogItem[]>(['catalog', user], (prev) =>
        prev?.map((item) => (item.id === updated.id ? updated : item)),
      );
      void queryClient.invalidateQueries({ queryKey: ['catalogChips', user] });
    },
  });

  const duplicateItemMutation = useMutation({
    mutationFn: (value: FoodEditorValue) => mealsApi.createCatalogItem(value),
    onSuccess: () => {
      setEditingItem(null);
      void queryClient.invalidateQueries({ queryKey: ['catalog', user] });
      void queryClient.invalidateQueries({ queryKey: ['catalogChips', user] });
    },
  });

  const deleteItemMutation = useMutation({
    mutationFn: (id: string) => mealsApi.deleteCatalogItem(id),
    onSuccess: (_, id) => {
      setDeletingItem(null);
      queryClient.setQueryData<CatalogItem[]>(['catalog', user], (prev) =>
        prev?.filter((item) => item.id !== id),
      );
      void queryClient.invalidateQueries({ queryKey: ['catalogChips', user] });
    },
  });

  if (!user) {
    return null;
  }

  const errorMessage =
    catalogQuery.error?.message ??
    favoriteMutation.error?.message ??
    updateItemMutation.error?.message ??
    duplicateItemMutation.error?.message ??
    deleteItemMutation.error?.message;

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const visibleItems =
    catalogQuery.data?.filter((item) =>
      item.name.toLowerCase().includes(normalizedQuery),
    ) ?? [];

  return (
    <Container maxWidth="sm" sx={{ py: 4 }}>
      <Stack spacing={3}>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 600 }}>
            Food Catalog
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Here are all the foods you&apos;ve logged! Star items to pin them to
            your quick-add chips.
          </Typography>
        </Box>

        {errorMessage && <Alert severity="error">{errorMessage}</Alert>}

        <TextField
          fullWidth
          size="small"
          value={searchQuery}
          onChange={(event) => setSearchQuery(event.target.value)}
          placeholder="Search foods"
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
                      <MacroValues
                        compact
                        calories={item.calories}
                        protein={item.protein}
                        carbs={item.carbs}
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
                          {item.isFavorite ? <StarIcon /> : <StarBorderIcon />}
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
            Delete &ldquo;{deletingItem?.name}&rdquo; from your catalog? Logged
            meals are kept.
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
  );
}
