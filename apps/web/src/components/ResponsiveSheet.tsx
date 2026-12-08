'use client';

import { Close as CloseIcon } from '@mui/icons-material';
import {
  Box,
  Dialog,
  IconButton,
  Skeleton,
  Stack,
  SwipeableDrawer,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { useId, type ReactNode, type SubmitEventHandler } from 'react';
import { SAFE_AREA_BOTTOM } from '@/lib/safe-area';

const noop = () => {};

/** Paper sizing shared by both presentations: never taller than most of the viewport. */
const sheetPaperSx = {
  display: 'flex',
  flexDirection: 'column',
  maxHeight: '85dvh',
} as const;

interface ResponsiveSheetProps {
  open: boolean;
  /** Dismiss request: backdrop tap, swipe down, Escape, or the close button. */
  onClose: () => void;
  title: string;
  subtitle?: string;
  /** Swaps the body for a placeholder so the sheet can open instantly. */
  loading?: boolean;
  /** Placeholder shown while loading. Defaults to generic text lines. */
  skeleton?: ReactNode;
  /** Optional sticky footer, e.g. a single action button. */
  actions?: ReactNode;
  /** Wraps the body and footer in a form. */
  onSubmit?: SubmitEventHandler<HTMLFormElement>;
  maxWidth?: 'xs' | 'sm' | 'md';
  children: ReactNode;
}

/**
 * One overlay primitive for the whole app: a swipeable bottom sheet below `md`,
 * a centered dialog from `md` up. Owns the header, the scrollable body, the
 * loading state and dismissal so callers only supply content.
 */
export function ResponsiveSheet({
  open,
  onClose,
  title,
  subtitle,
  loading = false,
  skeleton = <SheetSkeleton lines={4} />,
  actions,
  onSubmit,
  maxWidth = 'sm',
  children,
}: ResponsiveSheetProps) {
  const theme = useTheme();
  const isCompact = useMediaQuery(theme.breakpoints.down('md'));
  const titleId = useId();

  const header = (
    <Stack
      direction="row"
      spacing={1}
      sx={{ alignItems: 'flex-start', px: 2, pt: isCompact ? 1 : 2, pb: 1 }}
    >
      <Stack sx={{ flex: 1, minWidth: 0 }} spacing={0.25}>
        <Typography
          id={titleId}
          component="h2"
          variant="h6"
          sx={{ fontWeight: 600 }}
        >
          {title}
        </Typography>
        {subtitle && (
          <Typography variant="body2" color="text.secondary">
            {subtitle}
          </Typography>
        )}
      </Stack>
      <IconButton size="small" aria-label="Close" onClick={onClose}>
        <CloseIcon fontSize="small" />
      </IconButton>
    </Stack>
  );

  const bodyAndActions = (
    <>
      <Box
        sx={{
          flex: 1,
          minHeight: 0,
          overflowY: 'auto',
          overscrollBehavior: 'contain',
          py: 2,
          px: 4,
        }}
      >
        {loading ? skeleton : children}
      </Box>

      {actions && (
        <Stack
          direction="row"
          spacing={1}
          sx={{
            flexShrink: 0,
            justifyContent: 'flex-end',
            px: 2,
            py: 1.5,
            borderTop: 1,
            borderColor: 'divider',
          }}
        >
          {actions}
        </Stack>
      )}
    </>
  );

  const content = (
    <>
      {header}
      {onSubmit ? (
        <Box
          component="form"
          onSubmit={onSubmit}
          sx={{
            display: 'flex',
            flexDirection: 'column',
            flex: 1,
            minHeight: 0,
          }}
        >
          {bodyAndActions}
        </Box>
      ) : (
        bodyAndActions
      )}
    </>
  );

  if (isCompact) {
    return (
      <SwipeableDrawer
        anchor="bottom"
        open={open}
        onOpen={noop}
        onClose={onClose}
        disableSwipeToOpen
        ModalProps={{ keepMounted: false }}
        slotProps={{
          paper: {
            sx: {
              ...sheetPaperSx,
              borderTopLeftRadius: 16,
              borderTopRightRadius: 16,
              pb: SAFE_AREA_BOTTOM,
            },
          },
        }}
      >
        <Box
          aria-hidden
          sx={{
            flexShrink: 0,
            width: 36,
            height: 4,
            mt: 1,
            borderRadius: 2,
            bgcolor: 'divider',
            mx: 'auto',
          }}
        />
        {content}
      </SwipeableDrawer>
    );
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth={maxWidth}
      aria-labelledby={titleId}
      slotProps={{ paper: { sx: sheetPaperSx } }}
    >
      {content}
    </Dialog>
  );
}

function SheetSkeleton({ lines }: { lines: number }) {
  return (
    <Stack spacing={2} sx={{ py: 1 }} aria-busy aria-label="Loading">
      {Array.from({ length: lines }, (_, index) => (
        <Stack key={index} spacing={0.5}>
          <Skeleton variant="text" width="45%" height={22} />
          <Skeleton variant="text" width="90%" />
        </Stack>
      ))}
    </Stack>
  );
}
