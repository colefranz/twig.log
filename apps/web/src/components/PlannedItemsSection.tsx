'use client';

import type { LogEntry } from '@branz/contracts';
import {
  Check as CheckIcon,
  PlaylistAdd as PlaylistAddIcon,
} from '@mui/icons-material';
import {
  Button,
  IconButton,
  Paper,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import { MealEntryRow } from '@/components/MealEntryRow';

interface PlannedItemsSectionProps {
  entries: LogEntry[];
  markingId?: string;
  deletingId?: string;
  onStartPlanning: () => void;
  onMarkEaten: (id: string) => void;
  onEdit: (entry: LogEntry) => void;
  onDelete: (id: string) => void;
}

export function PlannedItemsSection({
  entries,
  markingId,
  deletingId,
  onStartPlanning,
  onMarkEaten,
  onEdit,
  onDelete,
}: PlannedItemsSectionProps) {
  return (
    <Stack spacing={1.5}>
      <Typography variant="subtitle1">Planned Items</Typography>

      {entries.length === 0 ? (
        <Paper sx={{ p: 2 }}>
          <Stack spacing={1.5} sx={{ alignItems: 'flex-start' }}>
            <Typography variant="body2" color="text.secondary">
              No meals planned for this day yet.
            </Typography>
            <Button
              size="small"
              variant="outlined"
              color="info"
              startIcon={<PlaylistAddIcon />}
              onClick={onStartPlanning}
            >
              Go into planning mode
            </Button>
          </Stack>
        </Paper>
      ) : (
        entries.map((entry) => {
          const isBusy = markingId === entry.id || deletingId === entry.id;
          return (
            <MealEntryRow
              key={entry.id}
              entry={entry}
              disabled={isBusy}
              onEdit={onEdit}
              onDelete={onDelete}
              leadingAction={
                <Tooltip title="Mark as eaten">
                  <span>
                    <IconButton
                      size="small"
                      aria-label={`Mark ${entry.name} as eaten`}
                      disabled={isBusy}
                      onClick={() => onMarkEaten(entry.id)}
                    >
                      <CheckIcon />
                    </IconButton>
                  </span>
                </Tooltip>
              }
            />
          );
        })
      )}
    </Stack>
  );
}
