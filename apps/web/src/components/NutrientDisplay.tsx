import { Card, CardContent, Stack } from '@mui/material';
import type { ReactNode } from 'react';
import { DailyNutrientsHeader } from '@/components/DailyNutrientsEditor';

interface NutrientDisplayProps {
  action?: ReactNode;
  children: ReactNode;
}

export function NutrientDisplay({ action, children }: NutrientDisplayProps) {
  return (
    <Card variant="outlined">
      <CardContent>
        <Stack spacing={2}>
          <DailyNutrientsHeader action={action} />
          {children}
        </Stack>
      </CardContent>
    </Card>
  );
}
