'use client';

import type { ActivityLevel } from '@branz/contracts';
import {
  Button,
  Chip,
  List,
  ListItem,
  ListItemText,
  Stack,
  Typography,
} from '@mui/material';
import { ResponsiveSheet } from '@/components/ResponsiveSheet';

export interface ActivityLevelOption {
  readonly value: ActivityLevel;
  readonly label: string;
  readonly detail: string;
  readonly lifestyles: readonly string[];
}

export const ACTIVITY_LEVEL_OPTIONS: readonly ActivityLevelOption[] = [
  {
    value: 'inactive',
    label: 'Mostly sitting',
    detail:
      'Daily life only: mostly sitting, with everyday errands and little planned exercise.',
    lifestyles: [
      'Desk job, commuting by car, and evenings on the sofa.',
      'Works from home with few errands and no planned workouts.',
      'Retired or studying, with reading, screens, and light housework most of the day.',
    ],
  },
  {
    value: 'low-active',
    label: 'Some extra movement',
    detail:
      'Daily life plus about an hour of walking or light activity on a typical day.',
    lifestyles: [
      'Office job with a 30-minute walk each way to the train.',
      'Home with young children: on your feet a lot, but no formal workouts.',
      'Walks the dog for an hour, otherwise a mostly seated day.',
    ],
  },
  {
    value: 'active',
    label: 'Moving for much of the day',
    detail:
      'Daily life plus a couple of hours of walking, cycling, sport, or other exercise on a typical day.',
    lifestyles: [
      'Nurse, teacher, or server who is on their feet for most of a shift.',
      'Cycles to work and trains at the gym three or four times a week.',
      'Busy parent chasing kids, plus a daily run or fitness class.',
    ],
  },
  {
    value: 'very-active',
    label: 'Hard physical work or training',
    detail:
      'Daily life plus several hours of hard activity, such as strenuous work or serious training most days.',
    lifestyles: [
      'Construction, warehouse, or farm work with heavy lifting all day.',
      'Competitive athlete training several hours a day.',
      'Manual job plus hard training most evenings.',
    ],
  },
];

interface ActivityLevelGuideProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly selected: ActivityLevel | '';
}

export function ActivityLevelGuide({
  open,
  onClose,
  selected,
}: ActivityLevelGuideProps) {
  return (
    <ResponsiveSheet
      open={open}
      onClose={onClose}
      title="Choosing your activity level"
      subtitle="Pick the everyday pattern that looks most like a typical day, not your busiest week."
      actions={<Button onClick={onClose}>Got it</Button>}
    >
      <Stack spacing={3}>
        {ACTIVITY_LEVEL_OPTIONS.map((option) => (
          <Stack key={option.value} spacing={1}>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
              <Typography component="h3" variant="subtitle1">
                {option.label}
              </Typography>
              {option.value === selected && (
                <Chip size="small" color="primary" label="Selected" />
              )}
            </Stack>
            <Typography variant="body2" color="text.secondary">
              {option.detail}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Sounds like you if…
            </Typography>
            <List dense disablePadding>
              {option.lifestyles.map((lifestyle) => (
                <ListItem key={lifestyle} disableGutters>
                  <ListItemText
                    primary={lifestyle}
                    slotProps={{ primary: { variant: 'body2' } }}
                  />
                </ListItem>
              ))}
            </List>
          </Stack>
        ))}

        <Typography variant="body2" color="text.secondary">
          Pick the closest match — you can change it later.
        </Typography>
      </Stack>
    </ResponsiveSheet>
  );
}
