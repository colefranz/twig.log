import type { CatalogItem } from '@branz/contracts';
import {
  Editor,
  Element as SlateElement,
  Text,
  Transforms,
  type Descendant,
} from 'slate';

export const INITIAL_VALUE: Descendant[] = [
  { type: 'paragraph', children: [{ text: '' }] },
];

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

  return {
    text: text.replace(/[ \t]{2,}/g, ' ').trim(),
    items,
  };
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
