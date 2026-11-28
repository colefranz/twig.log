'use client';

import type { LogEntry } from '@branz/contracts';
import {
  DeleteOutlined as DeleteOutlineIcon,
  EditOutlined as EditOutlineIcon,
} from '@mui/icons-material';
import {
  Card,
  IconButton,
  List,
  ListItem,
  ListItemText,
  Stack,
  Typography,
} from '@mui/material';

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
      <Card variant="outlined" sx={{ p: 3, textAlign: 'center' }}>
        <Typography variant="body2" color="text.secondary">
          No meals logged for this day yet.
        </Typography>
      </Card>
    );
  }

  return (
    <Card variant="outlined">
      <List disablePadding>
        {entries.map((entry, idx) => (
          <ListItem key={entry.id} divider={idx < entries.length - 1}>
            <ListItemText
              primary={entry.name}
              secondary={`${entry.calories} kcal · ${entry.protein}g protein · ${entry.carbs}g carbs`}
            />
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
          </ListItem>
        ))}
      </List>
    </Card>
  );
}
