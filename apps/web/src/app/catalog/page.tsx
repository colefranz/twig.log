'use client';

import type { CatalogItem } from '@branz/contracts';
import {
  ArrowBack as ArrowBackIcon,
  EditOutlined as EditOutlineIcon,
  Star as StarIcon,
  StarBorder as StarBorderIcon,
} from '@mui/icons-material';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Container,
  Divider,
  IconButton,
  List,
  ListItem,
  ListItemText,
  Stack,
  Typography,
} from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  FoodEditorSheet,
  type FoodEditorValue,
} from '@/components/FoodEditorSheet';
import { useActiveUser } from '@/lib/auth';
import { mealsApi } from '@/lib/meals-api';

export default function CatalogPage() {
  const router = useRouter();
  const user = useActiveUser();
  const queryClient = useQueryClient();
  const [editingItem, setEditingItem] = useState<CatalogItem | null>(null);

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

  if (!user) {
    return null;
  }

  const errorMessage =
    catalogQuery.error?.message ??
    favoriteMutation.error?.message ??
    updateItemMutation.error?.message ??
    duplicateItemMutation.error?.message;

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

        {errorMessage && <Alert severity="error">{errorMessage}</Alert>}

        {catalogQuery.isLoading ? (
          <Stack sx={{ alignItems: 'center', py: 4 }}>
            <CircularProgress />
          </Stack>
        ) : (
          <Card variant="outlined">
            <CardContent>
              {catalogQuery.data && catalogQuery.data.length > 0 ? (
                <List disablePadding>
                  {catalogQuery.data.map((item, index) => (
                    <Box key={item.id}>
                      {index > 0 && <Divider />}
                      <ListItem
                        disableGutters
                        secondaryAction={
                          <Stack direction="row" spacing={0.5}>
                            <IconButton
                              edge="end"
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
                          </Stack>
                        }
                      >
                        <ListItemText
                          primary={item.name}
                          secondary={`${item.calories} kcal · ${item.protein}g P · ${item.carbs}g C · Logged ${item.logCount}x`}
                        />
                      </ListItem>
                    </Box>
                  ))}
                </List>
              ) : (
                <Typography variant="body2" color="text.secondary">
                  Log meals to build your reusable food catalog.
                </Typography>
              )}
            </CardContent>
          </Card>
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
    </Container>
  );
}
