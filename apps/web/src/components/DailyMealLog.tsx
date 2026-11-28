'use client';

import type { MealEntry } from '@branz/contracts';
import { DeleteOutlined as DeleteOutlineIcon } from '@mui/icons-material';
import {
  Card,
  IconButton,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  Typography,
} from '@mui/material';

interface DailyMealLogProps {
  entries: MealEntry[];
  deletingId?: string;
  onInspect: (entry: MealEntry) => void;
  onDelete: (entry: MealEntry) => void;
}

export function DailyMealLog({
  entries,
  deletingId,
  onInspect,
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
            disablePadding
            divider={idx < entries.length - 1}
            secondaryAction={
              <IconButton
                edge="end"
                aria-label={`Delete ${entry.name}`}
                disabled={deletingId === entry.id}
                onClick={() => onDelete(entry)}
              >
                <DeleteOutlineIcon />
              </IconButton>
            }
          >
            <ListItemButton
              onClick={() => onInspect(entry)}
              sx={{ py: 1.5, pr: 7 }}
            >
              <ListItemText
                primary={entry.name}
                secondary={`${entry.calories} kcal · ${entry.protein}g protein · ${entry.carbs}g carbs`}
              />
            </ListItemButton>
          </ListItem>
        ))}
      </List>
    </Card>
  );
}
