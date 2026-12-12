'use client';

import { ContentCopy as ContentCopyIcon } from '@mui/icons-material';
import {
  Alert,
  Button,
  CircularProgress,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useState } from 'react';
import { encodeSnapshotTransfer } from '@/lib/storage/snapshot-transfer';
import { useStorageAdapter } from '@/lib/storage/storage-context';

export function InstallHandoffSection() {
  const storage = useStorageAdapter();
  const [payload, setPayload] = useState<string | null>(null);
  const [showCode, setShowCode] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const createCode = async (): Promise<string | null> => {
    try {
      const snapshot = await storage.exportSnapshot();
      if (snapshot.people.length === 0) {
        setError('No profiles to move yet. Create a profile first.');
        return null;
      }
      return await encodeSnapshotTransfer(snapshot);
    } catch {
      setError('Could not create a transfer code. Try again.');
      return null;
    }
  };

  const handleCopyCode = async () => {
    setError(null);
    setNotice(null);
    setShowCode(false);
    setIsBusy(true);
    try {
      const code = await createCode();
      if (!code) return;
      try {
        await navigator.clipboard.writeText(code);
        setNotice('Transfer code copied.');
      } catch {
        setPayload(code);
        setShowCode(true);
        setError('Copying was blocked. Select the code and copy it manually.');
      }
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <Stack spacing={2}>
      <div>
        <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
          Bring your data into the installed app
        </Typography>
        <Typography variant="body2" color="text.secondary">
          An installed app can have its own storage. Copy a code here, then open
          the installed app, choose Switching devices?, and restore it. Your
          profiles, targets, catalog, meal logs, and Gemini API key come across.
        </Typography>
      </div>

      {error && <Alert severity="error">{error}</Alert>}
      {notice && <Alert severity="success">{notice}</Alert>}

      <Stack direction="row" sx={{ justifyContent: 'flex-end' }}>
        <Button
          variant="outlined"
          size="small"
          disabled={isBusy}
          startIcon={
            isBusy ? (
              <CircularProgress size={16} color="inherit" />
            ) : (
              <ContentCopyIcon />
            )
          }
          onClick={() => void handleCopyCode()}
        >
          {isBusy ? 'Copying…' : 'Copy code'}
        </Button>
      </Stack>

      {showCode && payload && (
        <TextField
          label="Transfer code"
          value={payload}
          multiline
          rows={4}
          fullWidth
          slotProps={{ input: { readOnly: true } }}
        />
      )}
    </Stack>
  );
}
