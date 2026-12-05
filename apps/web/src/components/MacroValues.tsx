import {
  MACRO_DEFINITIONS,
  MACRO_KEYS,
  type MacroTotals,
} from '@branz/contracts';
import { Box } from '@mui/material';
import { Fragment } from 'react';

export interface MacroValuesProps {
  macros: MacroTotals;
  compact?: boolean;
  suffix?: string;
}

export function MacroValues({
  macros,
  compact = false,
  suffix,
}: MacroValuesProps) {
  return (
    <>
      {MACRO_KEYS.map((key, index) => {
        const definition = MACRO_DEFINITIONS[key];
        const label = compact
          ? definition.compactUnit
          : definition.label.toLowerCase();
        const value =
          definition.unit === 'g'
            ? `${macros[key]}${definition.unit} ${label}`
            : `${macros[key]} ${definition.unit}`;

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
