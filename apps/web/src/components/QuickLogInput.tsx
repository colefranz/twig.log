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
  FormControlLabel,
  IconButton,
  ListItemIcon,
  Menu,
  MenuItem,
  Stack,
  Switch,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import {
  forwardRef,
  useCallback,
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
import { createEditor, type Descendant } from 'slate';
import { withHistory } from 'slate-history';
import {
  DefaultPlaceholder,
  Editable,
  ReactEditor,
  Slate,
  withReact,
  type RenderElementProps,
  type RenderPlaceholderProps,
} from 'slate-react';
import { AiIcon } from '@/components/AiIcon';
import { CatalogItemToken } from '@/components/CatalogItemToken';
import { CatalogSearchList } from '@/components/CatalogSearchList';
import { QuickAddChips } from '@/components/QuickAddChips';
import { usePlatform } from '@/hooks/usePlatform';
import type { AiDisabledReason } from '@/lib/ai/useAiAvailability';
import { sortCatalogItems } from '@/lib/catalog-sort';
import type { CustomElement } from '@/lib/slate-types';
import {
  appendCatalogItem,
  hasContent,
  hasFreeText,
  INITIAL_VALUE,
  listInlineItems,
  resetEditor,
  serializeInput,
} from '@/lib/inline-editor';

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

function renderElement({ attributes, children, element }: RenderElementProps) {
  if (element.type === 'catalog-item') {
    return (
      <CatalogItemToken attributes={attributes} element={element}>
        {children}
      </CatalogItemToken>
    );
  }
  return (
    <p {...attributes} style={{ margin: 0 }}>
      {children}
    </p>
  );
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
  const aiEnabled = aiDisabledReason === null;
  const renderPlaceholder = useCallback(
    ({ attributes, children }: RenderPlaceholderProps) => (
      <DefaultPlaceholder attributes={attributes}>
        {aiEnabled && (
          <>
            <AiIcon fontSize="inherit" titleAccess="" />
            &nbsp;
          </>
        )}
        {children}
      </DefaultPlaceholder>
    ),
    [aiEnabled],
  );
  const editor = useMemo(() => {
    const next = withHistory(withReact(createEditor()));
    const { isInline, isVoid } = next;
    next.isInline = (element: CustomElement) =>
      element.type === 'catalog-item' || isInline(element);
    next.isVoid = (element: CustomElement) =>
      element.type === 'catalog-item' || isVoid(element);
    return next;
  }, []);

  const [value, setValue] = useState<Descendant[]>(INITIAL_VALUE);
  const activeItemIds = useMemo(
    () => listInlineItems(value).map((item) => item.id),
    [value],
  );
  const favoriteItems = useMemo(
    () =>
      sortCatalogItems(
        catalogItems.filter((item) => item.isFavorite),
        'recent',
      ),
    [catalogItems],
  );
  const [inputBox, setInputBox] = useState<HTMLElement | null>(null);
  useImperativeHandle(
    ref,
    () => ({
      focus: () => ReactEditor.focus(editor),
      scrollIntoView: () =>
        inputBox?.scrollIntoView({ behavior: 'smooth', block: 'center' }),
    }),
    [editor, inputBox],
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
  const isCatalogOnly =
    !hasFreeText(value) && activeItemIds.length > 0 && !hasAttachments;
  const canSubmit =
    !isPending &&
    (isCatalogOnly || (aiEnabled && (hasContent(value) || hasAttachments)));

  const inputHelp = isPlanning
    ? 'Plan a meal for later or attach a photo.'
    : 'Enter what you ate or attach a photo.';
  const placeholder =
    aiDisabledReason === 'offline'
      ? 'AI logging is paused while offline. Logging old entries still works.'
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

  const removeImage = (index: number) => {
    setImageAttachments((prev) => {
      URL.revokeObjectURL(prev[index].preview);
      return prev.filter((_, i) => i !== index);
    });
  };

  const addQuickItem = (item: CatalogItem) => {
    appendCatalogItem(editor, item);
    ReactEditor.focus(editor);
  };

  const selectSearchItem = (item: CatalogItem) => {
    appendCatalogItem(editor, item);
    onCatalogItemUsed(item);
    ReactEditor.focus(editor);
  };

  const submit = async () => {
    if (!canSubmit) return;
    const { text, items } = serializeInput(editor.children);
    try {
      await onSubmit({
        rawText: text,
        images: imageAttachments.map((image) => image.attachment),
        attachedFoods: items,
        isCatalogOnly:
          !hasFreeText(editor.children) &&
          items.length > 0 &&
          imageAttachments.length === 0,
        isPlanning,
      });
      resetEditor(editor);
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
    if (ReactEditor.isComposing(editor)) {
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
            borderColor: isPlanning ? 'info.main' : 'divider',
            boxShadow: (theme) =>
              isPlanning
                ? `0 0 0 4px ${alpha(theme.palette.info.main, 0.14)}`
                : '0 2px 10px rgba(24, 28, 26, 0.03)',
            transition:
              'border-color 0.2s ease, box-shadow 0.2s ease, border-width 0.2s ease',
            opacity: isPending ? 0.6 : 1,
            '&:hover': {
              borderColor: (theme) =>
                isPlanning
                  ? theme.palette.info.main
                  : alpha(theme.palette.primary.main, 0.5),
            },
            '&:focus-within': {
              borderColor: isPlanning ? 'info.main' : 'primary.main',
              boxShadow: (theme) =>
                isPlanning
                  ? `0 0 0 4px ${alpha(theme.palette.info.main, 0.18)}`
                  : `0 0 0 4px ${alpha(theme.palette.primary.main, 0.1)}`,
            },
          }}
        >
          <Box sx={{ position: 'relative', px: 2 }}>
            <Slate
              editor={editor}
              value={value}
              onChange={(nextValue) => setValue(nextValue)}
            >
              <Editable
                readOnly={isPending}
                role="textbox"
                aria-multiline
                aria-label={isPlanning ? 'Plan food' : 'Food log'}
                placeholder={placeholder}
                renderElement={renderElement}
                renderPlaceholder={renderPlaceholder}
                onKeyDown={handleKeyDown}
                style={{
                  minHeight: 48,
                  maxHeight: 144,
                  overflowY: 'auto',
                  outline: 'none',
                  fontSize: '0.95rem',
                  lineHeight: 1.5,
                }}
              />
            </Slate>
          </Box>

          {hasAttachments && (
            <Box
              sx={{
                display: 'flex',
                gap: 1,
                flexWrap: 'wrap',
                alignItems: 'center',
                px: 2,
                pt: 1,
              }}
            >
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
                      top: -7,
                      right: -7,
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
                  color="info"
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
                  color: isPlanning ? 'info.main' : 'text.secondary',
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
                  bgcolor: 'primary.main',
                  color: 'primary.contrastText',
                  '&:hover': {
                    bgcolor: 'primary.dark',
                    color: 'primary.contrastText',
                  },
                  '&.Mui-disabled': {
                    bgcolor: 'action.disabledBackground',
                    color: 'action.disabled',
                  },
                }}
              >
                <SendIcon fontSize="medium" />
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

      <CatalogSearchList items={catalogItems} onSelect={selectSearchItem} />

      <QuickAddChips
        items={favoriteItems}
        disabled={isPending}
        onSelect={addQuickItem}
      />
    </>
  );
});
