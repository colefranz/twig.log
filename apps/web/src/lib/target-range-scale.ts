import type { TargetRange } from '@branz/contracts';

export const TARGET_RANGE_TAIL_SHARE = 0.03;

export interface TargetBarScale {
  readonly domainMax: number;
  readonly minPercent: number;
  readonly maxPercent: number;
  readonly targetPercent: number;
  readonly eatenPercent: number;
  readonly plannedPercent: number;
}

export function targetBarScale(
  range: TargetRange,
  current: number,
  planned: number,
  target: number,
): TargetBarScale {
  if (range.max <= 0) {
    return {
      domainMax: 0,
      minPercent: 0,
      maxPercent: 0,
      targetPercent: 0,
      eatenPercent: 0,
      plannedPercent: 0,
    };
  }

  const domainMax = range.max / (1 - TARGET_RANGE_TAIL_SHARE);

  return {
    domainMax,
    minPercent: percentOf(range.min, domainMax),
    maxPercent: percentOf(range.max, domainMax),
    targetPercent: percentOf(target, domainMax),
    eatenPercent: percentOf(current, domainMax),
    plannedPercent: percentOf(planned, domainMax),
  };
}

function percentOf(value: number, domainMax: number): number {
  return (value / domainMax) * 100;
}
