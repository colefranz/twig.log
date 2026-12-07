'use client';

import { pickNutrients, type LogEntry } from '@branz/contracts';
import {
  DeleteOutlined as DeleteOutlineIcon,
  EditOutlined as EditOutlineIcon,
} from '@mui/icons-material';
import { IconButton, Paper, Stack, Typography } from '@mui/material';
import dayjs from 'dayjs';
import { NutrientValues } from '@/components/NutrientValues';
import { NutritionItemRow } from '@/components/NutritionItemRow';

interface DailyMealLogProps {
  entries: LogEntry[];
  selectedDate: string;
  deletingId?: string;
  onEdit: (entry: LogEntry) => void;
  onDelete: (id: string) => void;
}

interface HourGroup {
  label: string;
  entries: LogEntry[];
}

function groupByHour(entries: LogEntry[]): HourGroup[] {
  const groups: HourGroup[] = [];

  for (const entry of entries) {
    const label = dayjs(entry.loggedAt).format('h:00 A');
    const group = groups.at(-1);
    if (group?.label === label) {
      group.entries.push(entry);
    } else {
      groups.push({ label, entries: [entry] });
    }
  }

  return groups;
}

function formatLogTitle(date: string): string {
  const today = dayjs().startOf('day');
  const target = dayjs(date).startOf('day');

  if (target.isSame(today, 'day')) return 'Eaten Today';
  if (target.isSame(today, 'year')) return `Eaten ${target.format('MMM D')}`;
  return `Eaten ${target.format('YYYY/MM/DD')}`;
}

export function DailyMealLog({
  entries,
  selectedDate,
  deletingId,
  onEdit,
  onDelete,
}: DailyMealLogProps) {
  return (
    <Stack spacing={1.5}>
      <Typography variant="subtitle1">
        {formatLogTitle(selectedDate)}
      </Typography>
      {entries.length === 0 ? (
        <Paper sx={{ p: 3, textAlign: 'center' }}>
          <Typography variant="body2" color="text.secondary">
            No meals logged for this day yet.
          </Typography>
        </Paper>
      ) : (
        groupByHour(entries).map((group) => (
          <Stack key={group.entries[0]?.id} spacing={1}>
            <Typography variant="subtitle2" color="text.secondary">
              {group.label}
            </Typography>
            {group.entries.map((entry) => (
              <Paper key={entry.id}>
                <NutritionItemRow
                  title={entry.name}
                  subtitle={<NutrientValues nutrients={pickNutrients(entry)} />}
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
        ))
      )}
    </Stack>
  );
}
