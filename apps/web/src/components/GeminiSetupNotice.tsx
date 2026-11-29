'use client';

import { Alert, Button } from '@mui/material';
import Link from 'next/link';

export function GeminiSetupNotice() {
  return (
    <Alert
      severity="info"
      action={
        <Button component={Link} href="/account" color="inherit" size="small">
          Add key
        </Button>
      }
    >
      Add your Gemini API key in Account to enable AI logging and suggestions.
    </Alert>
  );
}
