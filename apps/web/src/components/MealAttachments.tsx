'use client';

import { Cancel as CancelIcon, Close as CloseIcon } from '@mui/icons-material';
import { Box, Chip, IconButton, Stack } from '@mui/material';
import type { AccentColor } from '@/lib/accent';

export interface MealAttachmentPhoto {
  readonly key: string;
  readonly src: string;
  readonly alt: string;
  readonly removeLabel?: string;
}

export interface MealAttachmentFood {
  readonly key: string;
  readonly label: string;
  readonly removeLabel?: string;
}

interface MealAttachmentsProps {
  photos?: readonly MealAttachmentPhoto[];
  foods?: readonly MealAttachmentFood[];
  color?: AccentColor;
  disabled?: boolean;
  onRemovePhoto?: (key: string) => void;
  onRemoveFood?: (key: string) => void;
}

export function MealAttachments({
  photos = [],
  foods = [],
  color = 'primary',
  disabled = false,
  onRemovePhoto,
  onRemoveFood,
}: MealAttachmentsProps) {
  if (photos.length === 0 && foods.length === 0) {
    return null;
  }

  return (
    <Stack spacing={1}>
      {photos.length > 0 && (
        <Box
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 1,
          }}
        >
          {photos.map((photo) => (
            <Box
              key={photo.key}
              sx={{ position: 'relative', width: 64, height: 64 }}
            >
              <Box
                component="img"
                src={photo.src}
                alt={photo.alt}
                sx={{
                  width: 64,
                  height: 64,
                  objectFit: 'cover',
                  borderRadius: 1,
                }}
              />
              {onRemovePhoto && (
                <IconButton
                  size="small"
                  disabled={disabled}
                  onClick={() => onRemovePhoto(photo.key)}
                  aria-label={photo.removeLabel ?? 'Remove photo'}
                  sx={{
                    position: 'absolute',
                    top: -7,
                    right: -7,
                    bgcolor: 'background.paper',
                    boxShadow: 1,
                    p: 0.25,
                  }}
                >
                  <CloseIcon sx={{ fontSize: 14 }} />
                </IconButton>
              )}
            </Box>
          ))}
        </Box>
      )}

      {foods.length > 0 && (
        <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1 }}>
          {foods.map((food) => (
            <Chip
              key={food.key}
              size="small"
              color={color}
              variant="outlined"
              disabled={disabled}
              label={food.label}
              deleteIcon={
                onRemoveFood ? (
                  <CancelIcon aria-label={food.removeLabel ?? 'Remove food'} />
                ) : undefined
              }
              onDelete={onRemoveFood ? () => onRemoveFood(food.key) : undefined}
            />
          ))}
        </Stack>
      )}
    </Stack>
  );
}
