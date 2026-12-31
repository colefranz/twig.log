'use client';

import { pickNutrients, type LogEntry } from '@branz/contracts';
import {
  DeleteOutlined as DeleteOutlineIcon,
  EditOutlined as EditOutlineIcon,
  InfoOutlined as InfoOutlinedIcon,
} from '@mui/icons-material';
import {
  Chip,
  ClickAwayListener,
  IconButton,
  Paper,
  Tooltip,
} from '@mui/material';
import { useState, type ReactNode } from 'react';
import { NutrientValues } from '@/components/NutrientValues';
import { NutritionItemRow } from '@/components/NutritionItemRow';

interface MealEntryRowProps {
  entry: LogEntry;
  disabled?: boolean;
  onEdit: (entry: LogEntry) => void;
  onDelete: (id: string) => void;
  leadingAction?: ReactNode;
}

export function MealEntryRow({
  entry,
  disabled = false,
  onEdit,
  onDelete,
  leadingAction,
}: MealEntryRowProps) {
  const [isConfidenceTooltipOpen, setIsConfidenceTooltipOpen] = useState(false);
  const confidenceLabel =
    entry.confidence === undefined
      ? undefined
      : `Confidence: ${entry.confidence * 10}%`;
  const confidenceChip =
    confidenceLabel === undefined ? undefined : (
      <Chip
        component="button"
        type="button"
        color="primary"
        icon={<InfoOutlinedIcon />}
        label={confidenceLabel}
        size="small"
        variant="outlined"
        aria-label={`${confidenceLabel} for ${entry.name}`}
        onClick={
          entry.thoughts ? () => setIsConfidenceTooltipOpen(true) : undefined
        }
        sx={{
          height: 26,
          flexShrink: 0,
          cursor: entry.thoughts ? 'pointer' : undefined,
          '&:focus-visible': {
            outline: '2px solid',
            outlineColor: 'primary.main',
            outlineOffset: 2,
          },
          '& .MuiChip-icon': {
            color: 'inherit',
            fontSize: 16,
            ml: 1,
            mr: -0.5,
          },
          '& .MuiChip-label': {
            display: 'flex',
            alignItems: 'center',
            px: 1.25,
            lineHeight: 1,
          },
        }}
      />
    );
  const titleAdornment =
    confidenceChip && entry.thoughts ? (
      <ClickAwayListener onClickAway={() => setIsConfidenceTooltipOpen(false)}>
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            flexShrink: 0,
          }}
        >
          <Tooltip
            title={entry.thoughts}
            open={isConfidenceTooltipOpen}
            onOpen={() => setIsConfidenceTooltipOpen(true)}
            onClose={() => setIsConfidenceTooltipOpen(false)}
            disableTouchListener
          >
            {confidenceChip}
          </Tooltip>
        </span>
      </ClickAwayListener>
    ) : (
      confidenceChip
    );

  return (
    <Paper>
      <NutritionItemRow
        title={entry.name}
        titleAdornment={titleAdornment}
        subtitle={<NutrientValues nutrients={pickNutrients(entry)} />}
        truncateTitle
        actions={
          <>
            {leadingAction}
            <IconButton
              size="small"
              aria-label={`Edit ${entry.name}`}
              disabled={disabled}
              onClick={() => onEdit(entry)}
            >
              <EditOutlineIcon />
            </IconButton>
            <IconButton
              size="small"
              edge="end"
              aria-label={`Delete ${entry.name}`}
              disabled={disabled}
              onClick={() => onDelete(entry.id)}
            >
              <DeleteOutlineIcon />
            </IconButton>
          </>
        }
      />
    </Paper>
  );
}
