import { Box } from '@mui/material';

export interface MacroValuesProps {
  calories: number;
  protein: number;
  carbs: number;
  compact?: boolean;
  suffix?: string;
}

export function MacroValues({
  calories,
  protein,
  carbs,
  compact = false,
  suffix,
}: MacroValuesProps) {
  const proteinUnit = compact ? 'P' : 'protein';
  const carbsUnit = compact ? 'C' : 'carbs';

  return (
    <>
      <Box component="span" sx={{ color: 'secondary' }}>
        {calories} kcal
      </Box>
      <Box component="span" sx={{ color: 'text.secondary' }}>
        {' · '}
      </Box>
      <Box component="span" sx={{ color: 'success' }}>
        {protein}g {proteinUnit}
      </Box>
      <Box component="span" sx={{ color: 'text.secondary' }}>
        {' · '}
      </Box>
      <Box component="span" sx={{ color: 'warning' }}>
        {carbs}g {carbsUnit}
      </Box>
      {suffix && (
        <Box component="span" sx={{ color: 'text.secondary' }}>
          {` · ${suffix}`}
        </Box>
      )}
    </>
  );
}
