import { describe, expect, it } from 'vitest';
import { targetBarScale } from './target-range-scale';

describe('targetBarScale', () => {
  it('leaves a 3% tail after the range maximum', () => {
    const scale = targetBarScale({ min: 2090, max: 2310 }, 300, 0, 2200);

    expect(scale.domainMax).toBeCloseTo(2310 / 0.97);
    expect(scale.maxPercent).toBeCloseTo(97);
    expect(scale.minPercent).toBeCloseTo((2090 / 2310) * 97);
    expect(scale.targetPercent).toBeCloseTo((2200 / 2310) * 97);
    expect(scale.eatenPercent).toBeCloseTo((300 / 2310) * 97);
    expect(scale.plannedPercent).toBe(0);
  });

  it('keeps the range fixed when intake exceeds the maximum', () => {
    const scale = targetBarScale({ min: 2090, max: 2310 }, 3000, 0, 2200);

    expect(scale.domainMax).toBeCloseTo(2310 / 0.97);
    expect(scale.maxPercent).toBeCloseTo(97);
    expect(scale.targetPercent).toBeCloseTo((2200 / 2310) * 97);
    expect(scale.eatenPercent).toBeGreaterThan(scale.maxPercent);
  });

  it('keeps the range fixed when planned intake exceeds the maximum', () => {
    const scale = targetBarScale({ min: 2090, max: 2310 }, 2000, 1000, 2200);

    expect(scale.domainMax).toBeCloseTo(2310 / 0.97);
    expect(scale.maxPercent).toBeCloseTo(97);
    expect(scale.eatenPercent + scale.plannedPercent).toBeGreaterThan(
      scale.maxPercent,
    );
  });

  it('returns zero proportions without a range or intake', () => {
    expect(targetBarScale({ min: 0, max: 0 }, 0, 0, 0)).toEqual({
      domainMax: 0,
      minPercent: 0,
      maxPercent: 0,
      targetPercent: 0,
      eatenPercent: 0,
      plannedPercent: 0,
    });
  });
});
