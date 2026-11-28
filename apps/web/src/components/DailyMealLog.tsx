'use client';

import type { LogEntry } from '@branz/contracts';
import {
  DeleteOutlined as DeleteOutlineIcon,
  EditOutlined as EditOutlineIcon,
} from '@mui/icons-material';
import { IconButton, Paper, Stack, Typography } from '@mui/material';

interface DailyMealLogProps {
  entries: LogEntry[];
  deletingId?: string;
  onEdit: (entry: LogEntry) => void;
  onDelete: (id: string) => void;
}

export function DailyMealLog({
  entries,
  deletingId,
  onEdit,
  onDelete,
}: DailyMealLogProps) {
  if (entries.length === 0) {
    return (
      <Paper sx={{ p: 3, textAlign: 'center' }}>
        <Typography variant="body2" color="text.secondary">
          No meals logged for this day yet.
        </Typography>
      </Paper>
    );
  }

  return (
    <Stack spacing={1.5}>
      {entries.map((entry) => (
        <Paper
          key={entry.id}
          sx={{ p: 1.5, pl: 2, display: 'flex', alignItems: 'center' }}
        >
          <Stack spacing={0.25} sx={{ flex: 1, minWidth: 0 }}>
            <Typography variant="subtitle1" noWrap>
              {entry.name}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {entry.calories} kcal · {entry.protein}g protein · {entry.carbs}g
              carbs
            </Typography>
          </Stack>
          <Stack direction="row">
            <IconButton
              edge="end"
              aria-label={`Edit ${entry.name}`}
              disabled={deletingId === entry.id}
              onClick={() => onEdit(entry)}
            >
              <EditOutlineIcon />
            </IconButton>
            <IconButton
              edge="end"
              aria-label={`Delete ${entry.name}`}
              disabled={deletingId === entry.id}
              onClick={() => onDelete(entry.id)}
            >
              <DeleteOutlineIcon />
            </IconButton>
          </Stack>
        </Paper>
      ))}
    </Stack>
  );
}
