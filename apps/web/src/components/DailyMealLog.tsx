'use client';

import type { MealEntry } from '@branz/contracts';
import { DeleteOutlined as DeleteOutlineIcon } from '@mui/icons-material';
import {
  Card,
  IconButton,
  List,
  ListItem,
  ListItemText,
  Typography,
} from '@mui/material';

interface DailyMealLogProps {
  entries: MealEntry[];
  deletingId?: string;
  onDelete: (id: string) => void;
}

export function DailyMealLog({
  entries,
  deletingId,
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
          <ListItem
            key={entry.id}
            divider={idx < entries.length - 1}
            secondaryAction={
              <IconButton
                edge="end"
                aria-label={`Delete ${entry.name}`}
                disabled={deletingId === entry.id}
                onClick={() => onDelete(entry.id)}
              >
                <DeleteOutlineIcon />
              </IconButton>
            }
          >
            <ListItemText
              primary={entry.name}
              secondary={`${entry.calories} kcal · ${entry.protein}g protein · ${entry.carbs}g carbs`}
            />
          </ListItem>
        ))}
      </List>
    </Card>
  );
}
