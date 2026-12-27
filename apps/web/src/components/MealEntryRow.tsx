'use client';

import { pickNutrients, type LogEntry } from '@branz/contracts';
import {
  DeleteOutlined as DeleteOutlineIcon,
  EditOutlined as EditOutlineIcon,
} from '@mui/icons-material';
import { IconButton, Paper } from '@mui/material';
import type { ReactNode } from 'react';
import { NutrientValues } from '@/components/NutrientValues';
import { NutritionItemRow } from '@/components/NutritionItemRow';

interface MealEntryRowProps {
  entry: LogEntry;
  disabled?: boolean;
  onEdit: (entry: LogEntry) => void;
  onDelete: (id: string) => void;
  leadingAction?: ReactNode;
}

export function MealEntryRow({
  entry,
  disabled = false,
  onEdit,
  onDelete,
  leadingAction,
}: MealEntryRowProps) {
  return (
    <Paper>
      <NutritionItemRow
        title={entry.name}
        subtitle={<NutrientValues nutrients={pickNutrients(entry)} />}
        truncateTitle
        actions={
          <>
            {leadingAction}
            <IconButton
              size="small"
              aria-label={`Edit ${entry.name}`}
              disabled={disabled}
              onClick={() => onEdit(entry)}
            >
              <EditOutlineIcon />
            </IconButton>
            <IconButton
              size="small"
              edge="end"
              aria-label={`Delete ${entry.name}`}
              disabled={disabled}
              onClick={() => onDelete(entry.id)}
            >
              <DeleteOutlineIcon />
            </IconButton>
          </>
        }
      />
    </Paper>
  );
}
