'use client';

import type { LogEntry } from '@branz/contracts';
import {
  DeleteOutlined as DeleteOutlineIcon,
  EditOutlined as EditOutlineIcon,
} from '@mui/icons-material';
import { IconButton, Paper, Stack, Typography } from '@mui/material';
import { MacroValues } from '@/components/MacroValues';
import { NutritionItemRow } from '@/components/NutritionItemRow';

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
        <Paper key={entry.id}>
          <NutritionItemRow
            title={entry.name}
            subtitle={
              <MacroValues
                calories={entry.calories}
                protein={entry.protein}
                carbs={entry.carbs}
              />
            }
            truncateTitle
            actions={
              <>
                <IconButton
                  size="small"
                  aria-label={`Edit ${entry.name}`}
                  disabled={deletingId === entry.id}
                  onClick={() => onEdit(entry)}
                >
                  <EditOutlineIcon />
                </IconButton>
                <IconButton
                  size="small"
                  edge="end"
                  aria-label={`Delete ${entry.name}`}
                  disabled={deletingId === entry.id}
                  onClick={() => onDelete(entry.id)}
                >
                  <DeleteOutlineIcon />
                </IconButton>
              </>
            }
          />
        </Paper>
      ))}
    </Stack>
  );
}
