'use client';

import {
  ChevronLeft as ChevronLeftIcon,
  ChevronRight as ChevronRightIcon,
} from '@mui/icons-material';
import { IconButton, Stack, Typography } from '@mui/material';
import dayjs from 'dayjs';

interface DateNavigatorHeaderProps {
  selectedDate: string;
  onChangeDate: (nextDate: string) => void;
}

function formatDateLabel(date: string): string {
  const today = dayjs().startOf('day');
  const target = dayjs(date).startOf('day');
  const diffDays = today.diff(target, 'day');

  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  return target.format('ddd, MMM D');
}

export function DateNavigatorHeader({
  selectedDate,
  onChangeDate,
}: DateNavigatorHeaderProps) {
  const today = dayjs().format('YYYY-MM-DD');
  const isToday = selectedDate >= today;

  return (
    <Stack
      direction="row"
      sx={{ alignItems: 'center', justifyContent: 'space-between', py: 1 }}
    >
      <IconButton
        aria-label="Previous day"
        onClick={() =>
          onChangeDate(
            dayjs(selectedDate).subtract(1, 'day').format('YYYY-MM-DD'),
          )
        }
      >
        <ChevronLeftIcon />
      </IconButton>

      <Typography variant="h5" component="h1" sx={{ fontWeight: 600 }}>
        {formatDateLabel(selectedDate)}
      </Typography>

      <IconButton
        aria-label="Next day"
        disabled={isToday}
        onClick={() =>
          onChangeDate(dayjs(selectedDate).add(1, 'day').format('YYYY-MM-DD'))
        }
      >
        <ChevronRightIcon />
      </IconButton>
    </Stack>
  );
}
