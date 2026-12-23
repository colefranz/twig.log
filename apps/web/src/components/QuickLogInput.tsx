'use client';

import {
  AddAPhoto as AddAPhotoIcon,
  PhotoLibrary as PhotoLibraryIcon,
  Send as SendIcon,
} from '@mui/icons-material';
import {
  Box,
  CircularProgress,
  FormControlLabel,
  IconButton,
  ListItemIcon,
  Menu,
  MenuItem,
  Stack,
  Switch,
  TextField,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import {
  forwardRef,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent,
} from 'react';
import type { CatalogItem, ImageAttachment } from '@branz/contracts';
import { planningAccent } from '@/lib/accent';
import { AiIcon } from '@/components/AiIcon';
import { CatalogSearchList } from '@/components/CatalogSearchList';
import { MealAttachments } from '@/components/MealAttachments';
import { QuickAddChips } from '@/components/QuickAddChips';
import { usePlatform } from '@/hooks/usePlatform';
import type { AiDisabledReason } from '@/lib/ai/useAiAvailability';
import { sortCatalogItems } from '@/lib/catalog-sort';
import { inlineItemLabel } from '@/lib/inline-catalog';

const MAX_DIMENSION = 1536;
const JPEG_QUALITY = 0.8;
const MAX_IMAGES = 5;
const SUBMIT_TRANSITION = '0.15s ease';

interface ImageAttachmentDraft {
  attachment: ImageAttachment;
  preview: string; // object URL for thumbnail
}

interface AttachedFoodDraft {
  key: string;
  item: CatalogItem;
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

export interface QuickLogSubmission {
  rawText: string;
  images: ImageAttachment[];
  attachedFoods: CatalogItem[];
  isCatalogOnly: boolean;
  isPlanning: boolean;
}

export interface QuickLogInputHandle {
  focus: () => void;
  scrollIntoView: () => void;
}

interface QuickLogInputProps {
  catalogItems: CatalogItem[];
  aiDisabledReason: AiDisabledReason;
  isPending: boolean;
  isPlanning: boolean;
  onPlanningChange: (isPlanning: boolean) => void;
  onCatalogItemUsed: (item: CatalogItem) => void;
  onSubmit: (submission: QuickLogSubmission) => Promise<unknown>;
}

export const QuickLogInput = forwardRef<
  QuickLogInputHandle,
  QuickLogInputProps
>(function QuickLogInput(
  {
    catalogItems,
    aiDisabledReason,
    isPending,
    isPlanning,
    onPlanningChange,
    onCatalogItemUsed,
    onSubmit,
  },
  ref,
) {
  const platform = usePlatform();
  const aiEnabled = aiDisabledReason !== 'missing-key';
  const [text, setText] = useState('');
  const [attachedFoods, setAttachedFoods] = useState<AttachedFoodDraft[]>([]);
  const favoriteItems = useMemo(
    () =>
      sortCatalogItems(
        catalogItems.filter((item) => item.isFavorite),
        'recent',
      ),
    [catalogItems],
  );
  const [inputBox, setInputBox] = useState<HTMLElement | null>(null);
  const textInputRef = useRef<HTMLTextAreaElement>(null);
  const draftCounter = useRef(0);
  useImperativeHandle(
    ref,
    () => ({
      focus: () => textInputRef.current?.focus(),
      scrollIntoView: () =>
        inputBox?.scrollIntoView({ behavior: 'smooth', block: 'center' }),
    }),
    [inputBox],
  );
  const [imageAttachments, setImageAttachments] = useState<
    ImageAttachmentDraft[]
  >([]);
  const [attachMenuAnchor, setAttachMenuAnchor] = useState<HTMLElement | null>(
    null,
  );
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const hasAttachments = imageAttachments.length > 0;
  const accent = isPlanning ? planningAccent : 'primary';
  const isCatalogOnly =
    text.trim() === '' && attachedFoods.length > 0 && !hasAttachments;
  const canSubmit =
    !isPending &&
    (isCatalogOnly || (aiEnabled && (text.trim() !== '' || hasAttachments)));
  const willUseAi = canSubmit && !isCatalogOnly;

  const inputHelp = isPlanning
    ? 'Plan a meal for later or attach a photo.'
    : 'Enter what you ate or attach a photo.';
  const placeholder =
    aiDisabledReason === 'offline'
      ? 'Offline — entries will be queued and logged when you reconnect.'
      : aiDisabledReason === 'missing-key'
        ? 'Add a Gemini API key in Account to log with text and photos.'
        : inputHelp;

  const addFiles = async (files: FileList | null) => {
    if (!files || !aiEnabled) return;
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

  const removeImage = (key: string) => {
    setImageAttachments((prev) => {
      const image = prev.find((entry) => entry.preview === key);
      if (image) {
        URL.revokeObjectURL(image.preview);
      }
      return prev.filter((entry) => entry.preview !== key);
    });
  };

  const addAttachedFood = (item: CatalogItem) => {
    draftCounter.current += 1;
    setAttachedFoods((prev) => [
      ...prev,
      { key: String(draftCounter.current), item },
    ]);
    textInputRef.current?.focus();
  };

  const removeAttachedFood = (key: string) => {
    setAttachedFoods((prev) => prev.filter((draft) => draft.key !== key));
  };

  const selectSearchItem = (item: CatalogItem) => {
    addAttachedFood(item);
    onCatalogItemUsed(item);
  };

  const submit = async () => {
    if (!canSubmit) return;
    try {
      await onSubmit({
        rawText: text.trim(),
        images: imageAttachments.map((image) => image.attachment),
        attachedFoods: attachedFoods.map((draft) => draft.item),
        isCatalogOnly,
        isPlanning,
      });
      setText('');
      setAttachedFoods([]);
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

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.nativeEvent.isComposing) {
      return;
    }
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void submit();
    }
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
    <>
      <form onSubmit={handleSubmit}>
        <Box
          ref={setInputBox}
          sx={{
            py: 1.5,
            bgcolor: 'background.paper',
            borderRadius: '16px',
            border: isPlanning ? '2px solid' : '1px solid',
            borderColor: isPlanning ? `${accent}.main` : 'divider',
            boxShadow: (theme) =>
              isPlanning
                ? `0 0 0 4px ${alpha(theme.palette[accent].main, 0.14)}`
                : '0 2px 10px rgba(24, 28, 26, 0.03)',
            transition:
              'border-color 0.2s ease, box-shadow 0.2s ease, border-width 0.2s ease',
            opacity: isPending ? 0.6 : 1,
            '&:hover': {
              borderColor: (theme) =>
                isPlanning
                  ? theme.palette[accent].main
                  : alpha(theme.palette.primary.main, 0.5),
            },
            '&:focus-within': {
              borderColor: isPlanning ? `${accent}.main` : 'primary.main',
              boxShadow: (theme) =>
                isPlanning
                  ? `0 0 0 4px ${alpha(theme.palette[accent].main, 0.18)}`
                  : `0 0 0 4px ${alpha(theme.palette.primary.main, 0.1)}`,
            },
          }}
        >
          <Box sx={{ px: 2 }}>
            <TextField
              fullWidth
              multiline
              variant="standard"
              inputRef={textInputRef}
              value={text}
              minRows={2}
              maxRows={6}
              disabled={isPending}
              placeholder={placeholder}
              onChange={(event) => setText(event.target.value)}
              onKeyDown={handleKeyDown}
              slotProps={{
                htmlInput: {
                  'aria-label': isPlanning ? 'Plan food' : 'Food log',
                  'aria-multiline': true,
                },
                input: { disableUnderline: true },
              }}
              sx={{
                '& .MuiInputBase-input': {
                  fontSize: '0.95rem',
                  lineHeight: 1.5,
                  overflowY: 'auto',
                },
              }}
            />
          </Box>

          {(hasAttachments || attachedFoods.length > 0) && (
            <Box sx={{ px: 2, pt: 1 }}>
              <MealAttachments
                photos={imageAttachments.map((image, index) => ({
                  key: image.preview,
                  src: image.preview,
                  alt: `Attachment ${index + 1}`,
                  removeLabel: `Remove attachment ${index + 1}`,
                }))}
                foods={attachedFoods.map((draft) => ({
                  key: draft.key,
                  label: `${inlineItemLabel(draft.item.name)} · ${draft.item.calories}`,
                  removeLabel: `Remove ${draft.item.name}`,
                }))}
                color={accent}
                disabled={isPending}
                onRemovePhoto={removeImage}
                onRemoveFood={removeAttachedFood}
              />
            </Box>
          )}

          <Stack
            direction="row"
            spacing={0.5}
            sx={{ px: 2, pt: 0.5, alignItems: 'center' }}
          >
            <IconButton
              size="small"
              onClick={handleAttachClick}
              disabled={!aiEnabled || imageAttachments.length >= MAX_IMAGES}
              aria-label="Attach photo"
            >
              <AddAPhotoIcon fontSize="small" />
            </IconButton>
            <Box sx={{ flexGrow: 1 }} />
            <FormControlLabel
              labelPlacement="start"
              label="Planning"
              control={
                <Switch
                  size="small"
                  color={accent}
                  checked={isPlanning}
                  disabled={isPending}
                  onChange={(event) => onPlanningChange(event.target.checked)}
                />
              }
              sx={{
                m: 0,
                mr: 0.5,
                flexShrink: 0,
                '& .MuiFormControlLabel-label': {
                  typography: 'caption',
                  color: isPlanning ? `${accent}.main` : 'text.secondary',
                  fontWeight: isPlanning ? 600 : 400,
                },
              }}
            />
            {isPending ? (
              <CircularProgress size={20} sx={{ m: 1 }} />
            ) : (
              <IconButton
                edge="end"
                size="small"
                onClick={submit}
                disabled={!canSubmit}
                aria-label={isPlanning ? 'Add planned food' : 'Log food'}
                sx={{
                  position: 'relative',
                  bgcolor: `${accent}.main`,
                  color: `${accent}.contrastText`,
                  transition: `background-color ${SUBMIT_TRANSITION}, color ${SUBMIT_TRANSITION}`,
                  '&:hover': {
                    bgcolor: `${accent}.dark`,
                    color: `${accent}.contrastText`,
                  },
                  '&.Mui-disabled': {
                    bgcolor: 'action.disabledBackground',
                    color: 'action.disabled',
                  },
                }}
              >
                <SendIcon fontSize="medium" />
                <Box
                  aria-hidden={!willUseAi}
                  sx={{
                    position: 'absolute',
                    top: -6,
                    right: -6,
                    width: 16,
                    height: 16,
                    borderRadius: '50%',
                    display: 'grid',
                    placeItems: 'center',
                    bgcolor: `${accent}.main`,
                    color: 'background.paper',
                    boxShadow: 1,
                    pointerEvents: 'none',
                    opacity: willUseAi ? 1 : 0,
                    transform: willUseAi ? 'scale(1)' : 'scale(0.6)',
                    transition: `opacity ${SUBMIT_TRANSITION}, transform ${SUBMIT_TRANSITION}`,
                  }}
                >
                  <AiIcon sx={{ fontSize: 11 }} />
                </Box>
              </IconButton>
            )}
          </Stack>
        </Box>

        <Menu
          anchorEl={attachMenuAnchor}
          open={Boolean(attachMenuAnchor)}
          onClose={() => setAttachMenuAnchor(null)}
        >
          <MenuItem onClick={chooseCamera}>
            <ListItemIcon>
              <AddAPhotoIcon />
            </ListItemIcon>
            Take photo
          </MenuItem>
          <MenuItem onClick={chooseGallery}>
            <ListItemIcon>
              <PhotoLibraryIcon />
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

      <CatalogSearchList
        items={catalogItems}
        color={accent}
        onSelect={selectSearchItem}
      />

      <QuickAddChips
        items={favoriteItems}
        color={accent}
        disabled={isPending}
        onSelect={addAttachedFood}
      />
    </>
  );
});
