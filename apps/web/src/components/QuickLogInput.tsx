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
  InputBase,
  ListItemIcon,
  Menu,
  MenuItem,
  Stack,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import {
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type MouseEvent,
} from 'react';
import type { CatalogItem, ImageAttachment } from '@branz/contracts';
import { CatalogItemChip } from '@/components/CatalogItemChip';
import { usePlatform } from '@/hooks/usePlatform';

const MAX_DIMENSION = 1536;
const JPEG_QUALITY = 0.8;
const MAX_IMAGES = 5;

interface ImageAttachmentDraft {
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
  chipAttachments: CatalogItem[];
  isPending: boolean;
  onRemoveChipAttachment: (catalogItemId: string) => void;
  onSubmit: (rawText: string, images: ImageAttachment[]) => Promise<unknown>;
}

export function QuickLogInput({
  chipAttachments,
  isPending,
  onRemoveChipAttachment,
  onSubmit,
}: QuickLogInputProps) {
  const platform = usePlatform();
  const [value, setValue] = useState('');
  const [imageAttachments, setImageAttachments] = useState<
    ImageAttachmentDraft[]
  >([]);
  const [attachMenuAnchor, setAttachMenuAnchor] = useState<HTMLElement | null>(
    null,
  );
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const canSubmit =
    (value.trim().length > 0 ||
      imageAttachments.length > 0 ||
      chipAttachments.length > 0) &&
    !isPending;

  const addFiles = async (files: FileList | null) => {
    if (!files) return;
    const remaining = MAX_IMAGES - imageAttachments.length;
    const toProcess = Array.from(files).slice(0, remaining);
    const results = await Promise.all(
      toProcess.map(async (f) => {
        const attachment = await compressImage(f);
        const preview = URL.createObjectURL(f);
        return { attachment, preview } satisfies ImageAttachmentDraft;
      }),
    );
    setImageAttachments((prev) => [...prev, ...results]);
  };

  const removeImage = (index: number) => {
    setImageAttachments((prev) => {
      URL.revokeObjectURL(prev[index].preview);
      return prev.filter((_, i) => i !== index);
    });
  };

  const submit = async () => {
    if (!canSubmit) return;
    try {
      await onSubmit(
        value.trim(),
        imageAttachments.map((image) => image.attachment),
      );
      setValue('');
      imageAttachments.forEach((image) => URL.revokeObjectURL(image.preview));
      setImageAttachments([]);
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
      <Box
        sx={{
          pb: 1,
          bgcolor: 'background.paper',
          borderRadius: '16px',
          border: '1px solid',
          borderColor: 'divider',
          boxShadow: '0 2px 10px rgba(24, 28, 26, 0.03)',
          transition: 'border-color 0.2s ease, box-shadow 0.2s ease',
          opacity: isPending ? 0.6 : 1,
          '&:hover': {
            borderColor: (theme) => alpha(theme.palette.primary.main, 0.5),
          },
          '&:focus-within': {
            borderColor: 'primary.main',
            boxShadow: (theme) =>
              `0 0 0 4px ${alpha(theme.palette.primary.main, 0.1)}`,
          },
        }}
      >
        <Stack
          direction="row"
          sx={{
            alignItems: 'start',
            px: 1,
            pt: 1.5,
          }}
        >
          <InputBase
            multiline
            minRows={1}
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
            placeholder={
              chipAttachments.length > 0
                ? 'Add a note, or send to log these'
                : 'Enter what you ate or attach a photo'
            }
            sx={{
              flexGrow: 1,
              alignItems: 'flex-start',
              '& .MuiInputBase-input': { p: 0 },
            }}
          />
          {isPending ? (
            <CircularProgress size={20} sx={{ my: 0.75, mr: 1 }} />
          ) : (
            <>
              <IconButton
                size="small"
                onClick={handleAttachClick}
                disabled={imageAttachments.length >= MAX_IMAGES}
              >
                <AddAPhotoIcon fontSize="small" />
              </IconButton>
              <IconButton
                size="small"
                onClick={submit}
                disabled={!canSubmit}
                color="primary"
              >
                <SendIcon fontSize="small" />
              </IconButton>
            </>
          )}
        </Stack>

        {(chipAttachments.length > 0 || imageAttachments.length > 0) && (
          <Box
            sx={{
              display: 'flex',
              gap: 1,
              flexWrap: 'wrap',
              alignItems: 'center',
              px: 1,
              pt: 1,
            }}
          >
            {chipAttachments.map((item) => (
              <CatalogItemChip
                key={item.id}
                item={item}
                highlighted
                onDelete={
                  isPending ? undefined : () => onRemoveChipAttachment(item.id)
                }
              />
            ))}
            {imageAttachments.map((img, i) => (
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
      </Box>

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
