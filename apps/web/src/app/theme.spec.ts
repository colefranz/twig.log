import { NUTRIENT_KEYS } from '@branz/contracts';
import { describe, expect, it } from 'vitest';
import { theme } from './theme';

describe('nutrient palette', () => {
  it.each([...NUTRIENT_KEYS])('%s is a complete palette color', (key) => {
    const color = theme.palette[key];

    expect(color.main).toMatch(/^#[0-9a-f]{6}$/i);
    expect(color.light).not.toBe(color.main);
    expect(color.dark).not.toBe(color.main);
    expect(color.contrastText).toMatch(/^#[0-9a-f]{6}$/i);
  });

  it('gives each nutrient a distinct main color', () => {
    const mains = NUTRIENT_KEYS.map((key) => theme.palette[key].main);

    expect(new Set(mains).size).toBe(NUTRIENT_KEYS.length);
  });
});
