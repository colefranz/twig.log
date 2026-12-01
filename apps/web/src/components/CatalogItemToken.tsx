'use client';

import type { CatalogItem } from '@branz/contracts';
import { Chip } from '@mui/material';
import { Transforms } from 'slate';
import {
  ReactEditor,
  useSlateStatic,
  type RenderElementProps,
} from 'slate-react';
import type { ReactNode } from 'react';
import { inlineItemLabel } from '@/lib/inline-catalog';
import type { CatalogItemElement } from '@/lib/slate-types';

interface CatalogItemTokenProps extends Omit<RenderElementProps, 'children'> {
  children: ReactNode;
}

export function CatalogItemToken({
  attributes,
  children,
  element,
}: CatalogItemTokenProps) {
  const editor = useSlateStatic();
  const item: CatalogItem = (element as CatalogItemElement).item;

  const handleDelete = () => {
    Transforms.removeNodes(editor, {
      at: ReactEditor.findPath(editor, element),
    });
    ReactEditor.focus(editor);
  };

  return (
    <span
      {...attributes}
      contentEditable={false}
      style={{ display: 'inline-block', verticalAlign: 'middle' }}
    >
      <Chip
        component="span"
        size="small"
        color="primary"
        variant="outlined"
        label={`${inlineItemLabel(item.name)} · ${item.calories}`}
        onDelete={handleDelete}
        onMouseDown={(event) => event.preventDefault()}
        sx={{ mx: 0.25 }}
      />
      {children}
    </span>
  );
}
