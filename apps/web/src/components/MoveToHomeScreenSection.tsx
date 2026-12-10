'use client';

import { ContentCopy as ContentCopyIcon } from '@mui/icons-material';
import {
  Alert,
  Button,
  Card,
  CardContent,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useState } from 'react';
import { usePlatform } from '@/hooks/usePlatform';
import { useIsStandalone } from '@/lib/pwa/standalone';
import { encodeSnapshotTransfer } from '@/lib/storage/snapshot-transfer';
import { useStorageAdapter } from '@/lib/storage/storage-context';

export function MoveToHomeScreenSection() {
  const storage = useStorageAdapter();
  const platform = usePlatform();
  const isStandalone = useIsStandalone();
  const [payload, setPayload] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (platform !== 'ios' || isStandalone) {
    return null;
  }

  const handleCreate = async () => {
    setError(null);
    setNotice(null);
    setIsCreating(true);
    try {
      const snapshot = await storage.exportSnapshot();
      if (snapshot.people.length === 0) {
        setError('No profiles to move yet. Create a profile first.');
        return;
      }
      setPayload(await encodeSnapshotTransfer(snapshot));
      setNotice(
        `Transfer code created for ${snapshot.people.length} ${
          snapshot.people.length === 1 ? 'person' : 'people'
        } and ${snapshot.logEntries.length} log entries.`,
      );
    } catch {
      setError('Could not create a transfer code. Try again.');
    } finally {
      setIsCreating(false);
    }
  };

  const copyText = async (text: string, message: string) => {
    setError(null);
    setNotice(null);
    try {
      await navigator.clipboard.writeText(text);
      setNotice(message);
    } catch {
      setError(
        'Copying was blocked. Select the code above and copy it manually.',
      );
    }
  };

  const handleCopyLink = () => {
    if (!payload) return;
    const basePath = (process.env.NEXT_PUBLIC_BASE_PATH ?? '').replace(
      /\/$/,
      '',
    );
    const url = `${window.location.origin}${basePath}/sign-in/#import=${encodeURIComponent(payload)}`;
    void copyText(url, 'Transfer link copied.');
  };

  return (
    <Card variant="outlined">
      <CardContent>
        <Stack spacing={2}>
          <div>
            <Typography variant="h6">Move data to Home Screen app</Typography>
            <Typography variant="body2" color="text.secondary">
              Safari and the Home Screen app store data separately on iPhone and
              iPad. Copy a transfer code here, install twig.log, then restore
              the code inside the app to bring your profiles, targets, catalog,
              and meal logs with you.
            </Typography>
          </div>

          {error && <Alert severity="error">{error}</Alert>}
          {notice && <Alert severity="success">{notice}</Alert>}

          {!payload ? (
            <Stack direction="row" sx={{ justifyContent: 'flex-end' }}>
              <Button
                variant="contained"
                size="small"
                disabled={isCreating}
                onClick={() => void handleCreate()}
              >
                {isCreating ? 'Creating…' : 'Create transfer code'}
              </Button>
            </Stack>
          ) : (
            <>
              <TextField
                label="Transfer code"
                value={payload}
                multiline
                rows={4}
                fullWidth
                slotProps={{ input: { readOnly: true } }}
              />
              <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap' }}>
                <Button
                  variant="outlined"
                  size="small"
                  startIcon={<ContentCopyIcon />}
                  onClick={() =>
                    void copyText(payload, 'Transfer code copied.')
                  }
                >
                  Copy code
                </Button>
                <Button
                  variant="outlined"
                  size="small"
                  onClick={handleCopyLink}
                >
                  Copy link
                </Button>
              </Stack>
              <Typography variant="body2" color="text.secondary">
                Next: Share &rarr; Add to Home Screen in Safari, open the app,
                then choose Restore browser session. Create a fresh code here
                any time if your data changes.
              </Typography>
            </>
          )}
        </Stack>
      </CardContent>
    </Card>
  );
}
