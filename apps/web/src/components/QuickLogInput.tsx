'use client';

import {
  Add as AddIcon,
  AddAPhoto as AddAPhotoIcon,
  Close as CloseIcon,
  PhotoLibrary as PhotoLibraryIcon,
  Send as SendIcon,
} from '@mui/icons-material';
import {
  Box,
  Button,
  CircularProgress,
  IconButton,
  InputBase,
  ListItemIcon,
  Menu,
  MenuItem,
  Popper,
  Stack,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type MouseEvent,
} from 'react';
import type { CatalogItem, ImageAttachment } from '@branz/contracts';
import { CatalogItemChip } from '@/components/CatalogItemChip';
import { CatalogSuggestionList } from '@/components/CatalogSuggestionList';
import { usePlatform } from '@/hooks/usePlatform';
import type { AiDisabledReason } from '@/lib/ai/useAiAvailability';

const MAX_DIMENSION = 1536;
const JPEG_QUALITY = 0.8;
const MAX_IMAGES = 5;
const MIN_SUGGESTION_LENGTH = 2;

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
  catalogItems: CatalogItem[];
  chipAttachments: CatalogItem[];
  aiDisabledReason: AiDisabledReason;
  isPending: boolean;
  onAddChipAttachment: (item: CatalogItem) => void;
  onRemoveChipAttachment: (catalogItemId: string) => void;
  onManualLog: () => void;
  onSubmit: (rawText: string, images: ImageAttachment[]) => Promise<unknown>;
}

function getWordAt(
  value: string,
  caret: number,
): { word: string; start: number; end: number } {
  const before = value.slice(0, caret).match(/\S*$/)?.[0] ?? '';
  const after = value.slice(caret).match(/^\S*/)?.[0] ?? '';
  return {
    word: `${before}${after}`,
    start: caret - before.length,
    end: caret + after.length,
  };
}

export function QuickLogInput({
  catalogItems,
  chipAttachments,
  aiDisabledReason,
  isPending,
  onAddChipAttachment,
  onRemoveChipAttachment,
  onManualLog,
  onSubmit,
}: QuickLogInputProps) {
  const platform = usePlatform();
  const aiEnabled = aiDisabledReason === null;
  const [value, setValue] = useState('');
  const [caretPosition, setCaretPosition] = useState(0);
  const [isFocused, setIsFocused] = useState(false);
  const [suggestionsEnabled, setSuggestionsEnabled] = useState(false);
  const [activeSuggestionIndex, setActiveSuggestionIndex] = useState(0);
  const [inputBox, setInputBox] = useState<HTMLElement | null>(null);
  const [imageAttachments, setImageAttachments] = useState<
    ImageAttachmentDraft[]
  >([]);
  const [attachMenuAnchor, setAttachMenuAnchor] = useState<HTMLElement | null>(
    null,
  );
  const inputRef = useRef<HTMLTextAreaElement | HTMLInputElement>(null);
  const pendingCaretRef = useRef<number | null>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const activeWord = getWordAt(value, caretPosition);
  const matches = useMemo(() => {
    const query = activeWord.word.trim().toLowerCase();
    if (query.length < MIN_SUGGESTION_LENGTH) {
      return [];
    }
    return catalogItems.filter((item) =>
      item.name
        .toLowerCase()
        .split(/\s+/)
        .some((word) => word.startsWith(query)),
    );
  }, [catalogItems, activeWord.word]);
  const showSuggestions = isFocused && suggestionsEnabled;
  const highlightedIndex = Math.min(
    activeSuggestionIndex,
    Math.max(0, matches.length - 1),
  );

  useEffect(() => {
    const caret = pendingCaretRef.current;
    if (caret === null) return;
    inputRef.current?.focus();
    inputRef.current?.setSelectionRange(caret, caret);
    pendingCaretRef.current = null;
  }, [value]);

  const syncCaret = (element: HTMLTextAreaElement | HTMLInputElement): void => {
    setCaretPosition(element.selectionStart ?? element.value.length);
  };

  const pickSuggestion = (item: CatalogItem) => {
    const { start, end } = getWordAt(value, caretPosition);
    const nextValue = `${value.slice(0, start)}${value.slice(end)}`.replace(
      /[ \t]{2,}/g,
      ' ',
    );
    const nextCaret = Math.min(start, nextValue.length);
    pendingCaretRef.current = nextCaret;
    setValue(nextValue);
    setCaretPosition(nextCaret);
    setSuggestionsEnabled(false);
    onAddChipAttachment(item);
  };

  const hasAiInput = value.trim().length > 0 || imageAttachments.length > 0;
  const hasAttachments =
    chipAttachments.length > 0 || imageAttachments.length > 0;
  const canSubmit =
    !isPending &&
    (aiEnabled
      ? hasAiInput || chipAttachments.length > 0
      : chipAttachments.length > 0 && !hasAiInput);

  const inputHelp = 'Enter what you ate or attach a photo.';
  const lookaheadHelp = 'Previous entries will match as you type.';
  const placeholder =
    aiDisabledReason === 'offline'
      ? 'AI logging is paused while offline. Catalog quick-add and manual logging still work.'
      : aiDisabledReason === 'missing-key'
        ? 'Quick-add from your catalog, or add a Gemini API key in Account to log with text and photos.'
        : [inputHelp, lookaheadHelp].join('\n');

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

  const submit = async () => {
    if (!canSubmit) return;
    try {
      await onSubmit(
        value.trim(),
        imageAttachments.map((image) => image.attachment),
      );
      setValue('');
      setCaretPosition(0);
      setSuggestionsEnabled(false);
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
        ref={setInputBox}
        sx={{
          py: 1.5,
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
            px: 2,
          }}
        >
          <InputBase
            multiline
            minRows={2}
            maxRows={6}
            inputRef={inputRef}
            inputProps={{
              'aria-autocomplete': 'list',
              'aria-expanded': showSuggestions,
              'aria-controls':
                showSuggestions && matches.length > 0
                  ? 'catalog-suggestions'
                  : undefined,
              'aria-activedescendant':
                showSuggestions && matches.length > 0
                  ? `catalog-suggestion-${highlightedIndex}`
                  : undefined,
            }}
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              syncCaret(e.target);
              setSuggestionsEnabled(true);
              setActiveSuggestionIndex(0);
            }}
            onClick={() => {
              if (inputRef.current) syncCaret(inputRef.current);
            }}
            onKeyUp={() => {
              if (inputRef.current) syncCaret(inputRef.current);
            }}
            onFocus={() => {
              setIsFocused(true);
              setSuggestionsEnabled(true);
            }}
            onBlur={() => setIsFocused(false)}
            onKeyDown={(e) => {
              if (showSuggestions && !e.shiftKey) {
                if (e.key === 'Escape') {
                  e.preventDefault();
                  setSuggestionsEnabled(false);
                  return;
                }
                if (matches.length > 0) {
                  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                    e.preventDefault();
                    const offset = e.key === 'ArrowDown' ? 1 : -1;
                    setActiveSuggestionIndex(
                      (highlightedIndex + offset + matches.length) %
                        matches.length,
                    );
                    return;
                  }
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    pickSuggestion(matches[highlightedIndex]);
                    return;
                  }
                }
              }
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void submit();
              }
            }}
            disabled={isPending}
            placeholder={placeholder}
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
                disabled={!aiEnabled || imageAttachments.length >= MAX_IMAGES}
              >
                <AddAPhotoIcon fontSize="small" />
              </IconButton>
              <IconButton
                edge="end"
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

        {hasAttachments && (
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

        {!hasAttachments && (
          <Box sx={{ px: 2, pt: 0.5 }}>
            <Button
              size="small"
              startIcon={<AddIcon />}
              disabled={isPending}
              onClick={onManualLog}
              sx={{ ml: -1 }}
            >
              Log food manually
            </Button>
          </Box>
        )}
      </Box>

      <Popper
        open={showSuggestions && Boolean(inputBox)}
        anchorEl={inputBox}
        placement="bottom-start"
        sx={{ zIndex: 'modal', width: inputBox?.clientWidth }}
      >
        <CatalogSuggestionList
          items={matches}
          activeIndex={highlightedIndex}
          onHover={setActiveSuggestionIndex}
          onSelect={pickSuggestion}
        />
      </Popper>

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
