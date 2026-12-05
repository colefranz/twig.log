import { NUTRIENT_DEFINITIONS, type NutrientValues } from '@branz/contracts';
import { Box } from '@mui/material';
import { Fragment } from 'react';
import { useVisibleNutrientKeys } from '@/components/NutrientVisibilityProvider';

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
        const definition = NUTRIENT_DEFINITIONS[key];
        const label = compact
          ? definition.compactUnit
          : definition.label.toLowerCase();
        const value =
          definition.unit === 'g'
            ? `${nutrients[key]}${definition.unit} ${label}`
            : `${nutrients[key]} ${definition.unit}`;

        return (
          <Fragment key={key}>
            {index > 0 && (
              <Box component="span" sx={{ color: 'text.secondary' }}>
                {' · '}
              </Box>
            )}
            <Box component="span" sx={{ color: key }}>
              {value}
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
