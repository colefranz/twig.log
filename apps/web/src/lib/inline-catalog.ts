const MAX_INLINE_ITEM_LENGTH = 24;

export function inlineItemLabel(name: string): string {
  const trimmed = name.trim();
  return trimmed.length <= MAX_INLINE_ITEM_LENGTH
    ? trimmed
    : `${trimmed.slice(0, MAX_INLINE_ITEM_LENGTH - 1).trimEnd()}…`;
}
