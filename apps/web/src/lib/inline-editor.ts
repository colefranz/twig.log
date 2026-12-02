import type { CatalogItem } from '@branz/contracts';
import {
  Editor,
  Element as SlateElement,
  Range,
  Text,
  Transforms,
  type Descendant,
} from 'slate';

export const INITIAL_VALUE: Descendant[] = [
  { type: 'paragraph', children: [{ text: '' }] },
];

export function getActiveMention(editor: Editor): string | null {
  const { selection } = editor;
  if (!selection || !Range.isCollapsed(selection)) {
    return null;
  }
  const [node] = Editor.node(editor, selection.anchor.path);
  if (!Text.isText(node)) {
    return null;
  }
  const before = node.text.slice(0, selection.anchor.offset);
  const match = before.match(/(?:^|\s)@(\S*)$/);
  return match ? match[1] : null;
}

export function hasContent(nodes: Descendant[]): boolean {
  return nodes.some((node) => {
    if (Text.isText(node)) {
      return node.text.trim().length > 0;
    }
    if (node.type === 'catalog-item') {
      return true;
    }
    return hasContent(node.children);
  });
}

export function hasFreeText(nodes: Descendant[]): boolean {
  return nodes.some((node) => {
    if (Text.isText(node)) {
      return node.text.trim().length > 0;
    }
    if (node.type === 'catalog-item') {
      return false;
    }
    return hasFreeText(node.children);
  });
}

export function listInlineItems(nodes: Descendant[]): CatalogItem[] {
  const items = new Map<string, CatalogItem>();
  for (const node of nodes) {
    if (!SlateElement.isElement(node)) {
      continue;
    }
    for (const child of node.children) {
      if (!Text.isText(child) && child.type === 'catalog-item') {
        items.set(child.item.id, child.item);
      }
    }
  }
  return [...items.values()];
}

export function serializeInput(nodes: Descendant[]): {
  text: string;
  items: CatalogItem[];
} {
  const items: CatalogItem[] = [];
  const text = nodes
    .map((node) => {
      if (!SlateElement.isElement(node)) {
        return '';
      }
      return node.children
        .map((child) => {
          if (Text.isText(child)) {
            return child.text;
          }
          if (child.type === 'catalog-item') {
            items.push(child.item);
            return ` ${child.item.name} `;
          }
          return '';
        })
        .join('');
    })
    .join('\n');

  const seen = new Set<string>();
  return {
    text: text.replace(/[ \t]{2,}/g, ' ').trim(),
    items: items.filter((item) => {
      if (seen.has(item.id)) {
        return false;
      }
      seen.add(item.id);
      return true;
    }),
  };
}

export function insertMentionTrigger(editor: Editor): void {
  if (!editor.selection) {
    Transforms.select(editor, Editor.end(editor, []));
  }
  const { selection } = editor;
  if (!selection) {
    return;
  }
  const [node] = Editor.node(editor, selection.anchor.path);
  const previousChar =
    Text.isText(node) && selection.anchor.offset > 0
      ? node.text[selection.anchor.offset - 1]
      : '';
  const prefix = previousChar && !/\s/.test(previousChar) ? ' @' : '@';
  Transforms.insertText(editor, prefix);
}

export function insertCatalogItem(editor: Editor, item: CatalogItem): void {
  const { selection } = editor;
  if (!selection || !Range.isCollapsed(selection)) {
    return;
  }
  const { anchor } = selection;
  const [node] = Editor.node(editor, anchor.path);
  if (!Text.isText(node)) {
    return;
  }

  const before = node.text.slice(0, anchor.offset).match(/\S*$/)?.[0] ?? '';
  const after = node.text.slice(anchor.offset).match(/^\S*/)?.[0] ?? '';
  const start = anchor.offset - before.length;
  const end = anchor.offset + after.length;

  Transforms.select(editor, {
    anchor: { path: anchor.path, offset: start },
    focus: { path: anchor.path, offset: end },
  });
  Transforms.delete(editor);
  insertItemNode(editor, item);
}

export function appendCatalogItem(editor: Editor, item: CatalogItem): void {
  Transforms.select(editor, Editor.end(editor, []));
  insertItemNode(editor, item);
}

function insertItemNode(editor: Editor, item: CatalogItem): void {
  Transforms.insertNodes(editor, {
    type: 'catalog-item',
    item,
    children: [{ text: '' }],
  });
  Transforms.move(editor, { distance: 1, unit: 'offset' });
}

export function resetEditor(editor: Editor): void {
  Transforms.select(editor, {
    anchor: Editor.start(editor, []),
    focus: Editor.end(editor, []),
  });
  Transforms.delete(editor);
  Transforms.select(editor, Editor.start(editor, []));
}
