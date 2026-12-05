import { emptyNutrientValues, type CatalogItem } from '@branz/contracts';
import { createEditor, Element as SlateElement, type Descendant } from 'slate';
import { describe, expect, it } from 'vitest';
import {
  appendCatalogItem,
  getActiveMention,
  hasFreeText,
  insertCatalogItem,
  insertMentionTrigger,
  listInlineItems,
  resetEditor,
  serializeInput,
} from './inline-editor';

const banana: CatalogItem = {
  id: '00000000-0000-4000-8000-000000000001',
  personId: '00000000-0000-4000-8000-000000000000',
  name: 'Banana',
  ...emptyNutrientValues(),
  calories: 140,
  protein: 1,
  carbs: 27,
  isFavorite: false,
  logCount: 1,
  lastLoggedAt: '2026-01-01T00:00:00.000Z',
};

describe('inline editor', () => {
  it('replaces the active word with a catalog item chip', () => {
    const editor = createEditor();
    editor.isInline = (element) => element.type === 'catalog-item';
    editor.isVoid = (element) => element.type === 'catalog-item';
    editor.children = [
      { type: 'paragraph', children: [{ text: 'I have half of banana' }] },
    ];
    editor.selection = {
      anchor: { path: [0, 0], offset: 20 },
      focus: { path: [0, 0], offset: 20 },
    };

    insertCatalogItem(editor, banana);

    expect(editor.children).toEqual([
      {
        type: 'paragraph',
        children: [
          { text: 'I have half of ' },
          { type: 'catalog-item', item: banana, children: [{ text: '' }] },
          { text: '' },
        ],
      },
    ]);
  });

  it('replaces an @mention with a catalog item chip', () => {
    const editor = createEditor();
    editor.isInline = (element) => element.type === 'catalog-item';
    editor.isVoid = (element) => element.type === 'catalog-item';
    editor.children = [
      { type: 'paragraph', children: [{ text: 'I have half of @ban' }] },
    ];
    editor.selection = {
      anchor: { path: [0, 0], offset: 19 },
      focus: { path: [0, 0], offset: 19 },
    };

    insertCatalogItem(editor, banana);

    expect(editor.children).toEqual([
      {
        type: 'paragraph',
        children: [
          { text: 'I have half of ' },
          { type: 'catalog-item', item: banana, children: [{ text: '' }] },
          { text: '' },
        ],
      },
    ]);
  });

  it('appends a catalog item at the end of the log', () => {
    const editor = createEditor();
    editor.isInline = (element) => element.type === 'catalog-item';
    editor.isVoid = (element) => element.type === 'catalog-item';
    editor.children = [{ type: 'paragraph', children: [{ text: 'Lunch' }] }];

    appendCatalogItem(editor, banana);

    expect(editor.children).toEqual([
      {
        type: 'paragraph',
        children: [
          { text: 'Lunch' },
          { type: 'catalog-item', item: banana, children: [{ text: '' }] },
          { text: '' },
        ],
      },
    ]);
  });

  it('appends another catalog item after an existing chip', () => {
    const editor = createEditor();
    editor.isInline = (element) => element.type === 'catalog-item';
    editor.isVoid = (element) => element.type === 'catalog-item';
    editor.children = [
      {
        type: 'paragraph',
        children: [
          { type: 'catalog-item', item: banana, children: [{ text: '' }] },
        ],
      },
    ];

    appendCatalogItem(editor, banana);

    const paragraph = editor.children[0];
    const chips = SlateElement.isElement(paragraph)
      ? paragraph.children.filter(
          (child) =>
            SlateElement.isElement(child) && child.type === 'catalog-item',
        )
      : [];

    expect(chips).toHaveLength(2);
  });

  it('serializes text and every attached food occurrence', () => {
    const nodes: Descendant[] = [
      {
        type: 'paragraph',
        children: [
          { text: 'I have half of ' },
          { type: 'catalog-item', item: banana, children: [{ text: '' }] },
          { text: '. 2 ' },
          { type: 'catalog-item', item: banana, children: [{ text: '' }] },
        ],
      },
    ];

    expect(serializeInput(nodes)).toEqual({
      text: 'I have half of Banana . 2 Banana',
      items: [banana, banana],
    });
  });

  it('lists unique inline catalog items', () => {
    const nodes: Descendant[] = [
      {
        type: 'paragraph',
        children: [
          { text: 'I have half of ' },
          { type: 'catalog-item', item: banana, children: [{ text: '' }] },
          { text: '. 2 ' },
          { type: 'catalog-item', item: banana, children: [{ text: '' }] },
        ],
      },
    ];

    expect(listInlineItems(nodes)).toEqual([banana]);
  });

  it('detects free text alongside catalog items', () => {
    expect(
      hasFreeText([
        {
          type: 'paragraph',
          children: [
            { text: 'I have half of ' },
            { type: 'catalog-item', item: banana, children: [{ text: '' }] },
          ],
        },
      ]),
    ).toBe(true);
  });

  it('ignores catalog items when detecting free text', () => {
    expect(
      hasFreeText([
        {
          type: 'paragraph',
          children: [
            { text: '  ' },
            { type: 'catalog-item', item: banana, children: [{ text: '' }] },
          ],
        },
      ]),
    ).toBe(false);
  });

  it('reads the mention query at the caret', () => {
    const editor = createEditor();
    editor.children = [
      { type: 'paragraph', children: [{ text: 'I have half of @ban' }] },
    ];
    editor.selection = {
      anchor: { path: [0, 0], offset: 19 },
      focus: { path: [0, 0], offset: 19 },
    };

    expect(getActiveMention(editor)).toBe('ban');
  });

  it('reads an empty mention query right after @', () => {
    const editor = createEditor();
    editor.children = [{ type: 'paragraph', children: [{ text: 'Lunch @' }] }];
    editor.selection = {
      anchor: { path: [0, 0], offset: 7 },
      focus: { path: [0, 0], offset: 7 },
    };

    expect(getActiveMention(editor)).toBe('');
  });

  it('ignores @ inside a word', () => {
    const editor = createEditor();
    editor.children = [
      { type: 'paragraph', children: [{ text: 'email@ban' }] },
    ];
    editor.selection = {
      anchor: { path: [0, 0], offset: 9 },
      focus: { path: [0, 0], offset: 9 },
    };

    expect(getActiveMention(editor)).toBeNull();
  });

  it('inserts an @ trigger at the caret', () => {
    const editor = createEditor();
    editor.children = [{ type: 'paragraph', children: [{ text: 'Lunch' }] }];
    editor.selection = {
      anchor: { path: [0, 0], offset: 5 },
      focus: { path: [0, 0], offset: 5 },
    };

    insertMentionTrigger(editor);

    expect(editor.children).toEqual([
      { type: 'paragraph', children: [{ text: 'Lunch @' }] },
    ]);
  });

  it('clears the editor back to an empty paragraph', () => {
    const editor = createEditor();
    editor.isInline = (element) => element.type === 'catalog-item';
    editor.isVoid = (element) => element.type === 'catalog-item';
    editor.children = [
      {
        type: 'paragraph',
        children: [
          { text: 'Banana' },
          { type: 'catalog-item', item: banana, children: [{ text: '' }] },
        ],
      },
      { type: 'paragraph', children: [{ text: 'Lunch' }] },
    ];

    resetEditor(editor);

    expect(editor.children).toEqual([
      { type: 'paragraph', children: [{ text: '' }] },
    ]);
  });
});
