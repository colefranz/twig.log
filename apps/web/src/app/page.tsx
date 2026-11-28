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
  Stack,
  Typography,
} from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { useRouter } from 'next/navigation';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { DailyMealLog } from '@/components/DailyMealLog';
import { DateNavigatorHeader } from '@/components/DateNavigatorHeader';
import {
  FoodEditorSheet,
  type FoodEditorValue,
} from '@/components/FoodEditorSheet';
import { MacroSummaryCard } from '@/components/MacroSummaryCard';
import { MealSuggestionsPanel } from '@/components/MealSuggestionsPanel';
import { QuickAddChips } from '@/components/QuickAddChips';
import { QuickLogInput } from '@/components/QuickLogInput';
import { clearStoredUser, useActiveUser } from '@/lib/auth';
import { mealsApi } from '@/lib/meals-api';
import type { ImageAttachment, LogEntry } from '@branz/contracts';

const emptySubscribe = () => () => {};
const getTodaySnapshot = () => dayjs().format('YYYY-MM-DD');
const getServerSnapshot = () => '';
const MAX_STAGED_CHIPS = 5;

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
  const [editingEntry, setEditingEntry] = useState<LogEntry | null>(null);
  const [stagedChipIds, setStagedChipIds] = useState<string[]>([]);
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
    queryKey: ['catalogChips', user],
    queryFn: () => mealsApi.getQuickAddChips(),
    enabled: Boolean(user),
  });

  const parseMutation = useMutation({
    mutationFn: ({
      rawText,
      images,
      catalogItemIds,
    }: {
      rawText: string;
      images: ImageAttachment[];
      catalogItemIds: string[];
    }) => mealsApi.parseMeals(selectedDate, rawText, images, catalogItemIds),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['meals', user, selectedDate],
      });
      void queryClient.invalidateQueries({
        queryKey: ['catalogChips', user],
      });
    },
  });

  const quickLogMutation = useMutation({
    mutationFn: (catalogItemIds: string[]) =>
      mealsApi.quickLogCatalogItems({ catalogItemIds, date: selectedDate }),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['meals', user, selectedDate],
      });
      void queryClient.invalidateQueries({
        queryKey: ['catalogChips', user],
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => mealsApi.deleteLogEntry(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['meals', user, selectedDate],
      });
    },
  });

  const updateEntryMutation = useMutation({
    mutationFn: ({ id, value }: { id: string; value: FoodEditorValue }) =>
      mealsApi.updateLogEntry(id, value),
    onSuccess: () => {
      setEditingEntry(null);
      void queryClient.invalidateQueries({
        queryKey: ['meals', user, selectedDate],
      });
    },
  });

  const logAsNewMutation = useMutation({
    mutationFn: ({ date, value }: { date: string; value: FoodEditorValue }) =>
      mealsApi.createLogEntry({ ...value, date }),
    onSuccess: () => {
      setEditingEntry(null);
      void queryClient.invalidateQueries({
        queryKey: ['meals', user, selectedDate],
      });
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

  const stagedChips = (chipsQuery.data ?? []).filter((item) =>
    stagedChipIds.includes(item.id),
  );

  const toggleChip = (catalogItemId: string) => {
    setStagedChipIds((prev) => {
      if (prev.includes(catalogItemId)) {
        return prev.filter((id) => id !== catalogItemId);
      }
      return prev.length < MAX_STAGED_CHIPS ? [...prev, catalogItemId] : prev;
    });
  };

  const handleSubmit = async (rawText: string, images: ImageAttachment[]) => {
    if (
      stagedChipIds.length > 0 &&
      rawText.length === 0 &&
      images.length === 0
    ) {
      await quickLogMutation.mutateAsync(stagedChipIds);
    } else {
      await parseMutation.mutateAsync({
        rawText,
        images,
        catalogItemIds: stagedChipIds,
      });
    }
    setStagedChipIds([]);
  };

  const errorMessage =
    mealsQuery.error?.message ??
    parseMutation.error?.message ??
    quickLogMutation.error?.message ??
    deleteMutation.error?.message ??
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
              setSelectedDateOverride(nextDate);
            }}
          />
        )}

        <QuickLogInput
          chipAttachments={stagedChips}
          isPending={
            parseMutation.isPending ||
            quickLogMutation.isPending ||
            !selectedDate
          }
          onRemoveChipAttachment={toggleChip}
          onSubmit={handleSubmit}
        />

        {chipsQuery.data && (
          <QuickAddChips
            items={chipsQuery.data}
            stagedIds={stagedChipIds}
            disabled={
              parseMutation.isPending ||
              quickLogMutation.isPending ||
              stagedChipIds.length >= MAX_STAGED_CHIPS
            }
            onSelect={toggleChip}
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
                deleteMutation.isPending ? deleteMutation.variables : undefined
              }
              onEdit={(entry) => {
                updateEntryMutation.reset();
                logAsNewMutation.reset();
                setEditingEntry(entry);
              }}
              onDelete={(id) => deleteMutation.mutate(id)}
            />
          </>
        ) : null}

        <MealSuggestionsPanel
          suggestions={suggestMutation.data?.suggestions ?? []}
          isPending={suggestMutation.isPending}
          error={suggestMutation.error?.message}
          disabled={!selectedDate}
          onSuggest={() => suggestMutation.mutate()}
        />
      </Stack>

      {editingEntry && (
        <FoodEditorSheet
          open
          title="Edit meal"
          item={editingEntry}
          secondaryLabel="Log as new item"
          isSaving={updateEntryMutation.isPending}
          isSavingSecondary={logAsNewMutation.isPending}
          error={
            updateEntryMutation.error?.message ??
            logAsNewMutation.error?.message
          }
          onClose={() => setEditingEntry(null)}
          onSave={(value) =>
            updateEntryMutation.mutate({ id: editingEntry.id, value })
          }
          onSaveSecondary={(value) =>
            logAsNewMutation.mutate({ date: selectedDate, value })
          }
        />
      )}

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
            Delete &ldquo;{user}&rdquo; and all of their logged meals? This
            cannot be undone.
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
