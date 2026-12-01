import type { CatalogItem } from '@branz/contracts';
import type { BaseEditor } from 'slate';
import type { ReactEditor } from 'slate-react';

export type CustomText = { text: string };

export type CatalogItemElement = {
  type: 'catalog-item';
  item: CatalogItem;
  children: CustomText[];
};

export type ParagraphElement = {
  type: 'paragraph';
  children: Array<CustomText | CatalogItemElement>;
};

export type CustomElement = ParagraphElement | CatalogItemElement;

declare module 'slate' {
  interface CustomTypes {
    Editor: BaseEditor & ReactEditor;
    Element: CustomElement;
    Text: CustomText;
  }
}
