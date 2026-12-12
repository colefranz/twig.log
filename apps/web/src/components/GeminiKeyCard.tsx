'use client';

import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Stack,
  Typography,
} from '@mui/material';
import type { SubmitEventHandler } from 'react';
import { GeminiKeyForm } from '@/components/GeminiKeyForm';
import { useGeminiKeyEditor } from '@/hooks/useGeminiKeyEditor';

export function GeminiKeyCard() {
  const editor = useGeminiKeyEditor();

  const handleSubmit: SubmitEventHandler<HTMLFormElement> = (event) => {
    event.preventDefault();

    if (!editor.value.trim() || !editor.isDirty) {
      return;
    }

    editor.save();
  };

  return (
    <Card variant="outlined">
      <CardContent>
        <Stack component="form" onSubmit={handleSubmit} spacing={2}>
          <Box>
            <Typography variant="h6">Gemini API Key</Typography>
            <Typography variant="body2" color="text.secondary">
              AI logging and photo analysis run directly from this browser.
            </Typography>
          </Box>

          <GeminiKeyForm editor={editor} />

          {editor.error && <Alert severity="error">{editor.error}</Alert>}

          {editor.isSaved && (
            <Alert severity="success">
              Gemini API key saved on this device.
            </Alert>
          )}

          <Stack
            direction="row"
            spacing={1}
            sx={{ justifyContent: 'flex-end' }}
          >
            {editor.hasKey && (
              <Button
                color="error"
                variant="outlined"
                size="small"
                onClick={editor.remove}
              >
                Remove key
              </Button>
            )}
            <Button
              type="submit"
              variant="contained"
              size="small"
              disabled={!editor.value.trim() || !editor.isDirty}
            >
              Save key
            </Button>
          </Stack>
        </Stack>
      </CardContent>
    </Card>
  );
}
