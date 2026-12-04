import { describe, expect, it } from 'vitest';
import { theme } from './theme';

const macroKeys = ['calories', 'protein', 'carbs'] as const;

describe('macro palette', () => {
  it.each(macroKeys)('%s is a complete palette color', (key) => {
    const color = theme.palette[key];

    expect(color.main).toMatch(/^#[0-9a-f]{6}$/i);
    expect(color.light).not.toBe(color.main);
    expect(color.dark).not.toBe(color.main);
    expect(color.contrastText).toMatch(/^#[0-9a-f]{6}$/i);
  });

  it('gives each macro a distinct main color', () => {
    const mains = macroKeys.map((key) => theme.palette[key].main);

    expect(new Set(mains).size).toBe(macroKeys.length);
  });
});
