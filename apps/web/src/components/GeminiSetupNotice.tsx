'use client';

import { Alert, Typography } from '@mui/material';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import Link from 'next/link';

export function GeminiSetupNotice() {
  return (
    <Link
      href="/account"
      style={{ display: 'block', color: 'inherit', textDecoration: 'none' }}
    >
      <Alert
        severity="info"
        action={<ChevronRightIcon fontSize="small" />}
        sx={{
          cursor: 'pointer',
          '&:focus-visible': {
            outline: '2px solid currentColor',
            outlineOffset: 2,
          },
        }}
      >
        Add your Gemini API key in Account to enable AI logging and suggestions.
        This is{' '}
        <Typography
          component="span"
          sx={{ fontWeight: 'bold', color: 'primary.main' }}
        >
          100% free
        </Typography>{' '}
        and very easy to set up.
      </Alert>
    </Link>
  );
}
