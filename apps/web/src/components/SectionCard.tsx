'use client';

import { Box, Card, CardContent, Stack, Typography } from '@mui/material';
import type { ReactNode } from 'react';

export interface SectionHeaderProps {
  readonly title: string;
  readonly subtitle?: string;
}

export function SectionHeader({ title, subtitle }: SectionHeaderProps) {
  return (
    <Box>
      <Typography variant="subtitle1">{title}</Typography>
      {subtitle && (
        <Typography variant="body2" color="text.secondary">
          {subtitle}
        </Typography>
      )}
    </Box>
  );
}

export interface SectionCardProps {
  readonly title?: string;
  readonly subtitle?: string;
  readonly spacing?: number;
  readonly children: ReactNode;
}

export function SectionCard({
  title,
  subtitle,
  spacing = 2,
  children,
}: SectionCardProps) {
  return (
    <Card variant="outlined">
      <CardContent>
        <Stack spacing={spacing}>
          {title && <SectionHeader title={title} subtitle={subtitle} />}
          {children}
        </Stack>
      </CardContent>
    </Card>
  );
}
