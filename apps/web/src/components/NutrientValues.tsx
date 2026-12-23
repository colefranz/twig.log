import type { NutrientValues } from '@branz/contracts';
import { Box } from '@mui/material';
import { Fragment } from 'react';
import { useVisibleNutrientKeys } from '@/components/NutrientVisibilityProvider';
import { nutrientPresentation } from '@/core/shared/nutrient-presentation';

export interface NutrientValuesProps {
  nutrients: NutrientValues;
  compact?: boolean;
  suffix?: string;
}

export function NutrientValues({
  nutrients,
  compact = false,
  suffix,
}: NutrientValuesProps) {
  const nutrientKeys = useVisibleNutrientKeys();

  return (
    <>
      {nutrientKeys.map((key, index) => {
        const nutrient = nutrientPresentation(key);

        return (
          <Fragment key={key}>
            {index > 0 && (
              <Box component="span" sx={{ color: 'text.secondary' }}>
                {' · '}
              </Box>
            )}
            <Box component="span" sx={{ color: nutrient.color }}>
              {nutrient.format(nutrients[key], { compact })}
            </Box>
          </Fragment>
        );
      })}
      {suffix && (
        <Box component="span" sx={{ color: 'text.secondary' }}>
          {` · ${suffix}`}
        </Box>
      )}
    </>
  );
}
