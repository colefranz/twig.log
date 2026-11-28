'use client';

import {
  Logout as LogoutIcon,
  MoreVert as MoreVertIcon,
} from '@mui/icons-material';
import {
  Alert,
  Button,
  CircularProgress,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  IconButton,
  Menu,
  MenuItem,
  Snackbar,
  Stack,
  Typography,
  type AlertColor,
} from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { useRouter } from 'next/navigation';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { DailyMealLog } from '@/components/DailyMealLog';
import { DateNavigatorHeader } from '@/components/DateNavigatorHeader';
import { MacroSummaryCard } from '@/components/MacroSummaryCard';
import { MealEntrySheet } from '@/components/MealEntrySheet';
import { MealSuggestionsPanel } from '@/components/MealSuggestionsPanel';
import { QuickAddChips } from '@/components/QuickAddChips';
import { QuickLogInput } from '@/components/QuickLogInput';
import { clearStoredUser, useActiveUser } from '@/lib/auth';
import { mealsApi } from '@/lib/meals-api';
import type {
  CreateMealEntryInput,
  ImageAttachment,
  MealEntry,
  MealSuggestion,
  PinFoodItemInput,
  UpdateMealEntryInput,
} from '@branz/contracts';

const emptySubscribe = () => () => {};
const getTodaySnapshot = () => dayjs().format('YYYY-MM-DD');
const getServerSnapshot = () => '';

interface Toast {
  message: string;
  severity?: AlertColor;
  undo?: () => Promise<void> | void;
}

export default function TrackerPage() {
  const router = useRouter();
  const user = useActiveUser();
  const today = useSyncExternalStore(
    emptySubscribe,
    getTodaySnapshot,
    getServerSnapshot,
  );
  const [selectedDateOverride, setSelectedDateOverride] = useState<
    string | null
  >(null);
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [inspecting, setInspecting] = useState<MealEntry | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const selectedDate = selectedDateOverride ?? today;
  const queryClient = useQueryClient();

  useEffect(() => {
    if (user === null) {
      router.replace('/sign-in');
    }
  }, [user, router]);

  const mealsQuery = useQuery({
    queryKey: ['meals', user, selectedDate],
    queryFn: () => mealsApi.getMeals(selectedDate),
    enabled: Boolean(user && selectedDate),
  });

  const chipsQuery = useQuery({
    queryKey: ['foodChips', user],
    queryFn: () => mealsApi.getQuickAddChips(),
    enabled: Boolean(user),
  });

  /** One refresh path for anything that can move the day's totals or chips. */
  const invalidateDay = () => {
    void queryClient.invalidateQueries({
      queryKey: ['meals', user, selectedDate],
    });
    void queryClient.invalidateQueries({
      queryKey: ['foodChips', user],
    });
  };

  const parseMutation = useMutation({
    mutationFn: ({
      rawText,
      images,
    }: {
      rawText: string;
      images: ImageAttachment[];
    }) => mealsApi.parseMeals(selectedDate, rawText, images),
    onSuccess: (entries) => {
      invalidateDay();
      if (entries.length === 0) return;
      setToast({
        message: `Logged ${entries.length} ${entries.length === 1 ? 'item' : 'items'}`,
        undo: async () => {
          await Promise.all(
            entries.map((entry) => mealsApi.deleteMeal(entry.id)),
          );
          invalidateDay();
        },
      });
    },
  });

  const quickLogMutation = useMutation({
    mutationFn: (foodItemId: string) =>
      mealsApi.quickLogFoodItem({ foodItemId, date: selectedDate }),
    onSuccess: () => {
      invalidateDay();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (entry: MealEntry) => mealsApi.deleteMeal(entry.id),
    onSuccess: (_result, entry) => {
      invalidateDay();
      setToast({
        message: `Deleted “${entry.name}”`,
        undo: async () => {
          await mealsApi.createMealEntry({
            date: entry.loggedDate,
            name: entry.name,
            calories: entry.calories,
            protein: entry.protein,
            carbs: entry.carbs,
          });
          invalidateDay();
        },
      });
    },
  });

  const createEntryMutation = useMutation({
    mutationFn: (input: CreateMealEntryInput) =>
      mealsApi.createMealEntry(input),
  });

  const updateEntryMutation = useMutation({
    mutationFn: ({
      entry,
      patch,
    }: {
      entry: MealEntry;
      patch: UpdateMealEntryInput;
    }) => mealsApi.updateMealEntry(entry.id, patch),
    onSuccess: () => {
      setInspecting(null);
      invalidateDay();
      setToast({ message: 'Entry updated' });
    },
  });

  const pinMutation = useMutation({
    mutationFn: (food: PinFoodItemInput) => mealsApi.pinFoodItem(food),
    onSuccess: (pinned) => {
      setInspecting(null);
      invalidateDay();
      void queryClient.invalidateQueries({ queryKey: ['foodCatalog', user] });
      setToast({ message: `“${pinned.name}” pinned to quick-add` });
    },
  });

  const suggestMutation = useMutation({
    mutationFn: () => mealsApi.suggestMeals(selectedDate),
  });

  const deleteUserMutation = useMutation({
    mutationFn: () => mealsApi.deleteCurrentUser(),
    onSuccess: () => {
      setConfirmDeleteOpen(false);
      clearStoredUser();
      queryClient.clear();
      router.replace('/sign-in');
    },
  });

  if (!user) {
    return null;
  }

  const handleLogout = () => {
    clearStoredUser();
    queryClient.clear();
    router.replace('/sign-in');
  };

  const handleUndo = () => {
    const undo = toast?.undo;
    setToast(null);
    if (undo) {
      Promise.resolve(undo()).catch((error: Error) => {
        setToast({ message: error.message, severity: 'error' });
      });
    }
  };

  const handleLogSuggestion = async (suggestion: MealSuggestion) => {
    const entry = await createEntryMutation
      .mutateAsync({ date: selectedDate, ...suggestion })
      .catch(() => null);
    if (!entry) return;

    invalidateDay();
    setToast({
      message: `Logged “${entry.name}”`,
      undo: async () => {
        await mealsApi.deleteMeal(entry.id);
        invalidateDay();
      },
    });
  };

  const errorMessage =
    mealsQuery.error?.message ??
    parseMutation.error?.message ??
    quickLogMutation.error?.message ??
    deleteMutation.error?.message ??
    createEntryMutation.error?.message ??
    updateEntryMutation.error?.message ??
    pinMutation.error?.message ??
    deleteUserMutation.error?.message;

  return (
    <Container maxWidth="sm" sx={{ py: 4 }}>
      <Stack spacing={3}>
        <Stack
          direction="row"
          sx={{ alignItems: 'center', justifyContent: 'space-between' }}
        >
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ textTransform: 'capitalize' }}
          >
            Signed in as {user}
          </Typography>
          <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
            <Button
              size="small"
              startIcon={<LogoutIcon />}
              onClick={handleLogout}
            >
              Logout
            </Button>
            <IconButton
              size="small"
              aria-label="User actions"
              onClick={(e) => setMenuAnchor(e.currentTarget)}
            >
              <MoreVertIcon fontSize="small" />
            </IconButton>
          </Stack>
        </Stack>

        <Menu
          anchorEl={menuAnchor}
          open={Boolean(menuAnchor)}
          onClose={() => setMenuAnchor(null)}
        >
          <MenuItem
            sx={{ color: 'error.main' }}
            onClick={() => {
              setMenuAnchor(null);
              setConfirmDeleteOpen(true);
            }}
          >
            Delete user
          </MenuItem>
        </Menu>

        {selectedDate && (
          <DateNavigatorHeader
            selectedDate={selectedDate}
            onChangeDate={(nextDate) => {
              suggestMutation.reset();
              setInspecting(null);
              setSelectedDateOverride(nextDate);
            }}
          />
        )}

        <QuickLogInput
          isPending={parseMutation.isPending || !selectedDate}
          onSubmit={(rawText, images) =>
            parseMutation.mutateAsync({ rawText, images })
          }
        />

        {chipsQuery.data && (
          <QuickAddChips
            items={chipsQuery.data}
            pendingId={
              quickLogMutation.isPending
                ? quickLogMutation.variables
                : undefined
            }
            onQuickAdd={(foodItemId) => quickLogMutation.mutate(foodItemId)}
          />
        )}

        {errorMessage && <Alert severity="error">{errorMessage}</Alert>}

        {!selectedDate || mealsQuery.isLoading ? (
          <Stack sx={{ alignItems: 'center', py: 4 }}>
            <CircularProgress />
          </Stack>
        ) : mealsQuery.data ? (
          <>
            <MacroSummaryCard
              totals={mealsQuery.data.totals}
              targets={mealsQuery.data.targets}
            />
            <DailyMealLog
              entries={mealsQuery.data.entries}
              deletingId={
                deleteMutation.isPending
                  ? deleteMutation.variables?.id
                  : undefined
              }
              onInspect={setInspecting}
              onDelete={(entry) => deleteMutation.mutate(entry)}
            />
          </>
        ) : null}

        <MealSuggestionsPanel
          suggestions={suggestMutation.data?.suggestions ?? []}
          isPending={suggestMutation.isPending}
          error={suggestMutation.error?.message}
          disabled={!selectedDate}
          onSuggest={() => suggestMutation.mutate()}
          onLogSuggestion={handleLogSuggestion}
        />
      </Stack>

      <MealEntrySheet
        entry={inspecting}
        isSaving={updateEntryMutation.isPending}
        isPinning={pinMutation.isPending}
        onClose={() => setInspecting(null)}
        onSave={(entry, patch) => updateEntryMutation.mutate({ entry, patch })}
        onPin={(food) => pinMutation.mutate(food)}
      />

      <Snackbar
        open={Boolean(toast)}
        autoHideDuration={toast?.undo ? 8000 : 4000}
        onClose={(_event, reason) => {
          if (reason !== 'clickaway') setToast(null);
        }}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert
          severity={toast?.severity ?? 'success'}
          variant="filled"
          onClose={() => setToast(null)}
          action={
            toast?.undo ? (
              <Button color="inherit" size="small" onClick={handleUndo}>
                Undo
              </Button>
            ) : undefined
          }
        >
          {toast?.message}
        </Alert>
      </Snackbar>

      <Dialog
        open={confirmDeleteOpen}
        onClose={() => {
          if (!deleteUserMutation.isPending) {
            setConfirmDeleteOpen(false);
          }
        }}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>Delete user</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Delete &ldquo;{user}&rdquo; and all of their logged meals and
            recipes? This cannot be undone.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button
            onClick={() => setConfirmDeleteOpen(false)}
            disabled={deleteUserMutation.isPending}
          >
            Cancel
          </Button>
          <Button
            color="error"
            variant="contained"
            disabled={deleteUserMutation.isPending}
            onClick={() => deleteUserMutation.mutate()}
          >
            Delete
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
}
