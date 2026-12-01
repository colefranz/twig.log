import { describe, expect, it } from 'vitest';
import { inlineItemLabel } from './inline-catalog';

describe('inline catalog labels', () => {
  it('keeps short names unchanged', () => {
    expect(inlineItemLabel('Chicken breast')).toBe('Chicken breast');
  });

  it('truncates long names to 24 characters', () => {
    const label = inlineItemLabel('Grilled chicken breast with avocado');

    expect(label.length).toBeLessThanOrEqual(24);
    expect(label.endsWith('…')).toBe(true);
  });
});
