'use client';

import type { ActivityLevel } from '@branz/contracts';
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Stack,
  Typography,
} from '@mui/material';
import { ResponsiveSheet } from '@/components/ResponsiveSheet';

export interface ActivityLevelOption {
  readonly value: ActivityLevel;
  readonly label: string;
  readonly steps: number;
  readonly detail: string;
  readonly lifestyles: readonly string[];
}

export const ACTIVITY_LEVEL_OPTIONS: readonly ActivityLevelOption[] = [
  {
    value: 'inactive',
    label: 'Mostly sitting',
    steps: 3000,
    detail:
      'Typical daily living only: mostly seated, with the walking that errands and getting around require.',
    lifestyles: [
      'Desk job and a car commute, with quiet evenings at home.',
      'Works from home: days pass between desk, kitchen, and sofa, with few errands.',
      'Retired or studying, with mostly seated hobbies and no regular exercise.',
    ],
  },
  {
    value: 'low-active',
    label: 'Some extra movement',
    steps: 6000,
    detail:
      'Typical daily living plus 30–60 minutes of moderate movement, like a brisk walk, most days.',
    lifestyles: [
      'Office job, but walks or cycles for half an hour each way.',
      'Home with young children: busy on your feet, with a daily pram walk.',
      'Walks the dog for an hour, or takes a gentle exercise class most days.',
    ],
  },
  {
    value: 'active',
    label: 'Moving for much of the day',
    steps: 10000,
    detail:
      'Typical daily living plus at least an hour of moderate movement most days, or a job that keeps you on your feet.',
    lifestyles: [
      'Nurse, teacher, or server who is on their feet for most of a shift.',
      'Trains or plays sport for an hour or more most days.',
      'Cycles or walks for around an hour a day, including the commute.',
    ],
  },
  {
    value: 'very-active',
    label: 'Hard physical work or training',
    steps: 13000,
    detail:
      'Typical daily living plus several hours of hard activity: strenuous work, or serious training most days.',
    lifestyles: [
      'Construction, farming, or warehouse work with heavy lifting all day.',
      'Trains for competition: several hours of hard training most days.',
      'Physical job plus a hard workout on most evenings.',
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
          <Card key={option.value} variant="outlined">
            <CardContent>
              <Stack spacing={1}>
                <Stack
                  direction="row"
                  spacing={1}
                  sx={{ alignItems: 'center' }}
                >
                  <Typography component="h3" variant="subtitle1">
                    {option.label}
                  </Typography>
                  {option.value === selected && (
                    <Chip size="small" color="primary" label="Selected" />
                  )}
                </Stack>
                <Typography variant="caption" color="text.secondary">
                  About {formatSteps(option.steps)} steps a day
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {option.detail}
                </Typography>
                <Stack spacing={0.5}>
                  <Typography variant="caption" color="text.secondary">
                    Sounds like you if…
                  </Typography>
                  <Box
                    component="ul"
                    sx={{
                      m: 0,
                      pl: 2.5,
                      listStyleType: 'disc',
                      '& > li + li': { mt: 0.5 },
                    }}
                  >
                    {option.lifestyles.map((lifestyle) => (
                      <Typography
                        key={lifestyle}
                        component="li"
                        variant="body2"
                        color="text.secondary"
                      >
                        {lifestyle}
                      </Typography>
                    ))}
                  </Box>
                </Stack>
              </Stack>
            </CardContent>
          </Card>
        ))}
      </Stack>
    </ResponsiveSheet>
  );
}

export function formatSteps(steps: number): string {
  return steps.toLocaleString('en-US');
}
