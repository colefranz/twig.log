'use client';

import {
  Visibility as VisibilityIcon,
  VisibilityOff as VisibilityOffIcon,
} from '@mui/icons-material';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  IconButton,
  InputAdornment,
  Link,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useState } from 'react';
import {
  clearGeminiApiKey,
  setGeminiApiKey,
  useGeminiApiKey,
} from '@/lib/ai/api-key';

export function GeminiKeyCard() {
  const apiKey = useGeminiApiKey();
  const [draft, setDraft] = useState<string | null>(null);
  const [showKey, setShowKey] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const value = draft ?? apiKey ?? '';
  const isDirty = value.trim() !== (apiKey ?? '');

  const handleSave = () => {
    setGeminiApiKey(value);
    setDraft(null);
    setSavedNotice(true);
  };

  const handleRemove = () => {
    clearGeminiApiKey();
    setDraft('');
    setSavedNotice(false);
  };

  return (
    <Card variant="outlined">
      <CardContent>
        <Stack spacing={2}>
          <Box>
            <Typography variant="h6">Gemini API Key</Typography>
            <Typography variant="body2" color="text.secondary">
              AI logging, photo analysis, and suggestions run directly from this
              browser.
            </Typography>
          </Box>

          <TextField
            fullWidth
            size="small"
            label="API key"
            type={showKey ? 'text' : 'password'}
            value={value}
            autoComplete="off"
            spellCheck={false}
            onChange={(event) => {
              setDraft(event.target.value);
              setSavedNotice(false);
            }}
            helperText={
              <>
                Stored only in this browser. Create a key at{' '}
                <Link
                  href="https://aistudio.google.com/app/apikey"
                  target="_blank"
                  rel="noreferrer"
                >
                  Google AI Studio
                </Link>
                .
              </>
            }
            slotProps={{
              input: {
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton
                      size="small"
                      edge="end"
                      aria-label={showKey ? 'Hide API key' : 'Show API key'}
                      onClick={() => setShowKey((visible) => !visible)}
                    >
                      {showKey ? <VisibilityOffIcon /> : <VisibilityIcon />}
                    </IconButton>
                  </InputAdornment>
                ),
              },
            }}
          />

          {savedNotice && (
            <Alert severity="success">
              Gemini API key saved on this device.
            </Alert>
          )}

          {!apiKey && (
            <Typography variant="body2" color="text.secondary">
              AI actions stay disabled until a key is saved.
            </Typography>
          )}

          <Stack
            direction="row"
            spacing={1}
            sx={{ justifyContent: 'flex-end' }}
          >
            {apiKey && (
              <Button
                color="error"
                variant="outlined"
                size="small"
                onClick={handleRemove}
              >
                Remove key
              </Button>
            )}
            <Button
              variant="contained"
              size="small"
              disabled={!value.trim() || !isDirty}
              onClick={handleSave}
            >
              Save key
            </Button>
          </Stack>
        </Stack>
      </CardContent>
    </Card>
  );
}
