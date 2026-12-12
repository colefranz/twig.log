'use client';

import {
  Visibility as VisibilityIcon,
  VisibilityOff as VisibilityOffIcon,
} from '@mui/icons-material';
import {
  Box,
  IconButton,
  InputAdornment,
  Link,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import type { GeminiKeyEditor } from '@/hooks/useGeminiKeyEditor';

interface GeminiKeyFormProps {
  readonly editor: GeminiKeyEditor;
}

export function GeminiKeyForm({ editor }: GeminiKeyFormProps) {
  return (
    <Stack spacing={2}>
      {!editor.hasKey && <GetKeyGuide />}

      <TextField
        fullWidth
        size="small"
        label="API key"
        type={editor.showKey ? 'text' : 'password'}
        value={editor.value}
        autoComplete="off"
        spellCheck={false}
        onChange={(event) => editor.setValue(event.target.value)}
        helperText="Saved in this browser and included in the backups and transfers you export."
        slotProps={{
          input: {
            endAdornment: (
              <InputAdornment position="end">
                <IconButton
                  size="small"
                  edge="end"
                  aria-label={editor.showKey ? 'Hide API key' : 'Show API key'}
                  onClick={editor.toggleVisible}
                >
                  {editor.showKey ? <VisibilityOffIcon /> : <VisibilityIcon />}
                </IconButton>
              </InputAdornment>
            ),
          },
        }}
      />
    </Stack>
  );
}

function GetKeyGuide() {
  return (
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
        <Typography component="li" variant="body2" color="text.secondary">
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
        <Typography component="li" variant="body2" color="text.secondary">
          Select <strong>Create API key</strong> and copy the key it generates.
        </Typography>
        <Typography component="li" variant="body2" color="text.secondary">
          Paste the key below and save it.
        </Typography>
      </Box>
    </Box>
  );
}
