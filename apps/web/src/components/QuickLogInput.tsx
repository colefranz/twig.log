'use client';

import {
  AddAPhoto as AddAPhotoIcon,
  Close as CloseIcon,
  PhotoLibrary as PhotoLibraryIcon,
  Send as SendIcon,
} from '@mui/icons-material';
import {
  Box,
  CircularProgress,
  IconButton,
  InputAdornment,
  ListItemIcon,
  Menu,
  MenuItem,
  TextField,
} from '@mui/material';
import {
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type MouseEvent,
} from 'react';
import type { ImageAttachment } from '@branz/contracts';
import { usePlatform } from '@/hooks/usePlatform';

const MAX_DIMENSION = 1536;
const JPEG_QUALITY = 0.8;
const MAX_IMAGES = 5;

interface StagedImage {
  attachment: ImageAttachment;
  preview: string; // object URL for thumbnail
}

async function compressImage(file: File): Promise<ImageAttachment> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(
    1,
    MAX_DIMENSION / Math.max(bitmap.width, bitmap.height),
  );
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);

  const canvas = new OffscreenCanvas(w, h);
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();

  const blob = await canvas.convertToBlob({
    type: 'image/jpeg',
    quality: JPEG_QUALITY,
  });
  const buffer = await blob.arrayBuffer();
  const data = btoa(
    new Uint8Array(buffer).reduce((s, b) => s + String.fromCharCode(b), ''),
  );
  return { data, mimeType: 'image/jpeg' };
}

interface QuickLogInputProps {
  isPending: boolean;
  onSubmit: (rawText: string, images: ImageAttachment[]) => Promise<unknown>;
}

export function QuickLogInput({ isPending, onSubmit }: QuickLogInputProps) {
  const platform = usePlatform();
  const [value, setValue] = useState('');
  const [staged, setStaged] = useState<StagedImage[]>([]);
  const [attachMenuAnchor, setAttachMenuAnchor] = useState<HTMLElement | null>(
    null,
  );
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const canSubmit =
    (value.trim().length > 0 || staged.length > 0) && !isPending;

  const addFiles = async (files: FileList | null) => {
    if (!files) return;
    const remaining = MAX_IMAGES - staged.length;
    const toProcess = Array.from(files).slice(0, remaining);
    const results = await Promise.all(
      toProcess.map(async (f) => {
        const attachment = await compressImage(f);
        const preview = URL.createObjectURL(f);
        return { attachment, preview } satisfies StagedImage;
      }),
    );
    setStaged((prev) => [...prev, ...results]);
  };

  const removeImage = (index: number) => {
    setStaged((prev) => {
      URL.revokeObjectURL(prev[index].preview);
      return prev.filter((_, i) => i !== index);
    });
  };

  const submit = async () => {
    if (!canSubmit) return;
    try {
      await onSubmit(
        value.trim(),
        staged.map((s) => s.attachment),
      );
      setValue('');
      staged.forEach((s) => URL.revokeObjectURL(s.preview));
      setStaged([]);
    } catch {
      // Keep input intact on error; parent displays the error alert.
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    void submit();
  };

  const handleAttachClick = (event: MouseEvent<HTMLElement>) => {
    if (platform === 'android') {
      setAttachMenuAnchor(event.currentTarget);
      return;
    }
    galleryInputRef.current?.click();
  };

  const chooseCamera = () => {
    setAttachMenuAnchor(null);
    cameraInputRef.current?.click();
  };

  const chooseGallery = () => {
    setAttachMenuAnchor(null);
    galleryInputRef.current?.click();
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    void addFiles(event.target.files);
    event.target.value = '';
  };

  return (
    <form onSubmit={handleSubmit}>
      {staged.length > 0 && (
        <Box sx={{ display: 'flex', gap: 1, mb: 1, flexWrap: 'wrap' }}>
          {staged.map((img, i) => (
            <Box
              key={img.preview}
              sx={{ position: 'relative', width: 64, height: 64 }}
            >
              <Box
                component="img"
                src={img.preview}
                alt={`Attachment ${i + 1}`}
                sx={{
                  width: 64,
                  height: 64,
                  objectFit: 'cover',
                  borderRadius: 1,
                }}
              />
              <IconButton
                size="small"
                onClick={() => removeImage(i)}
                sx={{
                  position: 'absolute',
                  top: -8,
                  right: -8,
                  bgcolor: 'background.paper',
                  boxShadow: 1,
                  p: 0.25,
                }}
              >
                <CloseIcon sx={{ fontSize: 14 }} />
              </IconButton>
            </Box>
          ))}
        </Box>
      )}

      <TextField
        fullWidth
        multiline
        minRows={2}
        maxRows={6}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            void submit();
          }
        }}
        disabled={isPending}
        placeholder="Enter what you ate or attach a photo..."
        slotProps={{
          input: {
            endAdornment: (
              <InputAdornment position="end">
                {isPending ? (
                  <CircularProgress size={20} />
                ) : (
                  <>
                    <IconButton
                      size="small"
                      onClick={handleAttachClick}
                      disabled={staged.length >= MAX_IMAGES}
                    >
                      <AddAPhotoIcon fontSize="small" />
                    </IconButton>
                    <IconButton
                      size="small"
                      onClick={submit}
                      disabled={!canSubmit}
                      color="primary"
                      edge="end"
                    >
                      <SendIcon fontSize="small" />
                    </IconButton>
                  </>
                )}
              </InputAdornment>
            ),
          },
        }}
      />

      <Menu
        anchorEl={attachMenuAnchor}
        open={Boolean(attachMenuAnchor)}
        onClose={() => setAttachMenuAnchor(null)}
      >
        <MenuItem onClick={chooseCamera}>
          <ListItemIcon>
            <AddAPhotoIcon fontSize="small" />
          </ListItemIcon>
          Take photo
        </MenuItem>
        <MenuItem onClick={chooseGallery}>
          <ListItemIcon>
            <PhotoLibraryIcon fontSize="small" />
          </ListItemIcon>
          Choose from gallery
        </MenuItem>
      </Menu>

      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={handleFileChange}
      />
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={handleFileChange}
      />
    </form>
  );
}
