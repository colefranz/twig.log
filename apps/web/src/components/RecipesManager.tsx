'use client';

import type {
  CreateRecipeInput,
  Recipe,
  UpdateRecipeInput,
} from '@branz/contracts';
import {
  Add as AddIcon,
  Delete as DeleteIcon,
  Edit as EditIcon,
} from '@mui/icons-material';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  List,
  ListItem,
  ListItemText,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { mealsApi } from '@/lib/meals-api';

interface RecipesManagerProps {
  userName: string;
}

export function RecipesManager({ userName }: RecipesManagerProps) {
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Recipe | null>(null);
  const [name, setName] = useState('');
  const [ingredients, setIngredients] = useState('');

  const recipesQuery = useQuery({
    queryKey: ['recipes', userName],
    queryFn: () => mealsApi.getRecipes(),
  });

  const invalidateRecipes = () =>
    queryClient.invalidateQueries({ queryKey: ['recipes', userName] });

  const createMutation = useMutation({
    mutationFn: (input: CreateRecipeInput) => mealsApi.createRecipe(input),
    onSuccess: () => {
      void invalidateRecipes();
      closeDialog();
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateRecipeInput }) =>
      mealsApi.updateRecipe(id, input),
    onSuccess: () => {
      void invalidateRecipes();
      closeDialog();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => mealsApi.deleteRecipe(id),
    onSuccess: () => {
      void invalidateRecipes();
    },
  });

  const openCreate = () => {
    setEditing(null);
    setName('');
    setIngredients('');
    setDialogOpen(true);
  };

  const openEdit = (recipe: Recipe) => {
    setEditing(recipe);
    setName(recipe.name);
    setIngredients(recipe.ingredients);
    setDialogOpen(true);
  };

  const closeDialog = () => {
    if (createMutation.isPending || updateMutation.isPending) return;
    setDialogOpen(false);
    setEditing(null);
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmedName = name.trim();
    const trimmedIngredients = ingredients.trim();
    if (!trimmedName || !trimmedIngredients) return;

    if (editing) {
      updateMutation.mutate({
        id: editing.id,
        input: { name: trimmedName, ingredients: trimmedIngredients },
      });
    } else {
      createMutation.mutate({
        name: trimmedName,
        ingredients: trimmedIngredients,
      });
    }
  };

  const isSaving = createMutation.isPending || updateMutation.isPending;
  const errorMessage =
    recipesQuery.error?.message ??
    createMutation.error?.message ??
    updateMutation.error?.message ??
    deleteMutation.error?.message;

  return (
    <Card variant="outlined">
      <CardContent>
        <Stack spacing={2}>
          <Stack
            direction="row"
            sx={{ alignItems: 'center', justifyContent: 'space-between' }}
          >
            <Box>
              <Typography variant="h6">Saved Recipes</Typography>
              <Typography variant="body2" color="text.secondary">
                Custom meal definitions used as context when logging food.
              </Typography>
            </Box>
            <Button
              size="small"
              variant="outlined"
              startIcon={<AddIcon />}
              onClick={openCreate}
            >
              Add Recipe
            </Button>
          </Stack>

          {errorMessage && <Alert severity="error">{errorMessage}</Alert>}

          {recipesQuery.isLoading ? (
            <Stack sx={{ alignItems: 'center', py: 2 }}>
              <CircularProgress size={24} />
            </Stack>
          ) : recipesQuery.data && recipesQuery.data.length > 0 ? (
            <List disablePadding>
              {recipesQuery.data.map((recipe, index) => (
                <Box key={recipe.id}>
                  {index > 0 && <Divider />}
                  <ListItem
                    disableGutters
                    secondaryAction={
                      <Stack direction="row" spacing={0.5}>
                        <IconButton
                          size="small"
                          aria-label={`Edit ${recipe.name}`}
                          onClick={() => openEdit(recipe)}
                        >
                          <EditIcon fontSize="small" />
                        </IconButton>
                        <IconButton
                          size="small"
                          aria-label={`Delete ${recipe.name}`}
                          disabled={
                            deleteMutation.isPending &&
                            deleteMutation.variables === recipe.id
                          }
                          onClick={() => deleteMutation.mutate(recipe.id)}
                        >
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      </Stack>
                    }
                  >
                    <ListItemText
                      primary={recipe.name}
                      secondary={recipe.ingredients}
                      sx={{ pr: 10 }}
                    />
                  </ListItem>
                </Box>
              ))}
            </List>
          ) : (
            <Typography variant="body2" color="text.secondary">
              No saved recipes yet.
            </Typography>
          )}
        </Stack>
      </CardContent>

      <Dialog open={dialogOpen} onClose={closeDialog} maxWidth="sm" fullWidth>
        <form onSubmit={handleSubmit}>
          <DialogTitle>{editing ? 'Edit Recipe' : 'New Recipe'}</DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ mt: 1 }}>
              <TextField
                label="Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                fullWidth
                placeholder="e.g., Morning Protein Shake"
              />
              <TextField
                label="Ingredients / Macros"
                value={ingredients}
                onChange={(e) => setIngredients(e.target.value)}
                required
                fullWidth
                multiline
                minRows={3}
                placeholder="e.g., 1 scoop whey, 8 oz whole milk, 1 banana"
              />
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={closeDialog} disabled={isSaving}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="contained"
              disabled={!name.trim() || !ingredients.trim() || isSaving}
            >
              {isSaving ? 'Saving...' : 'Save'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </Card>
  );
}
