'use client';

import type { LogEntry } from '@branz/contracts';
import { Paper, Stack, Typography } from '@mui/material';
import dayjs from 'dayjs';
import { MealEntryRow } from '@/components/MealEntryRow';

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
              <MealEntryRow
                key={entry.id}
                entry={entry}
                disabled={deletingId === entry.id}
                onEdit={onEdit}
                onDelete={onDelete}
              />
            ))}
          </Stack>
        ))
      )}
    </Stack>
  );
}
