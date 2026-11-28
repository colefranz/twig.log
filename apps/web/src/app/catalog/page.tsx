'use client';

import type { FoodItem } from '@branz/contracts';
import {
  ArrowBack as ArrowBackIcon,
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
import { useEffect } from 'react';
import { useActiveUser } from '@/lib/auth';
import { mealsApi } from '@/lib/meals-api';

export default function CatalogPage() {
  const router = useRouter();
  const user = useActiveUser();
  const queryClient = useQueryClient();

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

  if (!user) {
    return null;
  }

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
    </Container>
  );
}
