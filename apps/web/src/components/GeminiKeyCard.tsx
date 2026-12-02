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
import { useState, type SubmitEventHandler } from 'react';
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

  const handleSubmit: SubmitEventHandler<HTMLFormElement> = (event) => {
    event.preventDefault();
    if (!value.trim() || !isDirty) return;
    handleSave();
  };

  return (
    <Card variant="outlined">
      <CardContent>
        <Stack component="form" onSubmit={handleSubmit} spacing={2}>
          <Box>
            <Typography variant="h6">Gemini API Key</Typography>
            <Typography variant="body2" color="text.secondary">
              AI logging, photo analysis, and suggestions run directly from this
              browser.
            </Typography>
          </Box>

          {!apiKey && (
            <Box
              sx={{
                p: 2,
                borderRadius: 2,
                bgcolor: 'action.hover',
              }}
            >
              <Typography variant="subtitle2" sx={{ mb: 1 }}>
                Get a free key in about a minute
              </Typography>
              <Box
                component="ol"
                sx={{
                  m: 0,
                  pl: 2.5,
                  display: 'grid',
                  rowGap: 0.75,
                }}
              >
                <Typography
                  component="li"
                  variant="body2"
                  color="text.secondary"
                >
                  Open{' '}
                  <Link
                    href="https://aistudio.google.com/app/apikey"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Google AI Studio
                  </Link>{' '}
                  and sign in with a Google account.
                </Typography>
                <Typography
                  component="li"
                  variant="body2"
                  color="text.secondary"
                >
                  Select <strong>Create API key</strong> and copy the key it
                  generates.
                </Typography>
                <Typography
                  component="li"
                  variant="body2"
                  color="text.secondary"
                >
                  Paste the key below and choose <strong>Save key</strong>.
                </Typography>
              </Box>
            </Box>
          )}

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
            helperText="Stored only in this browser."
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
              type="submit"
              variant="contained"
              size="small"
              disabled={!value.trim() || !isDirty}
            >
              Save key
            </Button>
          </Stack>
        </Stack>
      </CardContent>
    </Card>
  );
}
