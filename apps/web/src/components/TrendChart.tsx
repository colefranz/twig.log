'use client';

import { Box } from '@mui/material';
import type { NutrientKey } from '@branz/contracts';

interface TrendChartProps {
  points: readonly number[];
  target: number;
  targetStep: number;
  label: string;
  color: NutrientKey;
}

function niceStep(span: number, base: number): number {
  const ideal = span / TICK_INTERVALS;
  const magnitude = 10 ** Math.floor(Math.log10(Math.max(ideal / base, 1)));
  const unit = base * magnitude;
  const candidates = [1, 2, 5, 10].map((multiple) => multiple * unit);

  return candidates.reduce((best, candidate) =>
    Math.abs(span / candidate - TICK_INTERVALS) <
    Math.abs(span / best - TICK_INTERVALS)
      ? candidate
      : best,
  );
}

const WIDTH = 100;
const HEIGHT = 120;
const VERTICAL_PADDING = 8;
const DOT_SIZE = 10;
const TICK_INTERVALS = 4;
const AXIS_WIDTH = 24;

export function TrendChart({
  points,
  target,
  targetStep,
  label,
  color,
}: TrendChartProps) {
  if (points.length === 0) {
    return null;
  }

  const plotted = target > 0 ? [...points, target] : points;
  const lowest = Math.min(...plotted);
  const highest = Math.max(...plotted);
  const padding = target > 0 ? target * 0.1 : Math.max(1, highest * 0.1);
  const paddedMin = Math.max(0, lowest - padding);
  const paddedMax = highest + padding;
  const step = niceStep(paddedMax - paddedMin, target > 0 ? targetStep : 1);
  const axisMin = Math.max(0, Math.floor(paddedMin / step) * step);
  const axisMax = Math.max(
    Math.ceil(paddedMax / step) * step,
    axisMin + step * TICK_INTERVALS,
  );
  const span = axisMax - axisMin;
  const ticks = Array.from(
    { length: Math.round(span / step) + 1 },
    (_, index) => axisMin + index * step,
  );

  const x = (index: number) =>
    points.length === 1 ? WIDTH / 2 : (index / (points.length - 1)) * WIDTH;
  const y = (value: number) =>
    HEIGHT -
    VERTICAL_PADDING -
    ((value - axisMin) / span) * (HEIGHT - VERTICAL_PADDING * 2);
  const line = points
    .map((value, index) => `${x(index)},${y(value)}`)
    .join(' ');

  return (
    <Box sx={{ display: 'flex', gap: 1, height: HEIGHT }}>
      <Box
        aria-hidden
        sx={{ position: 'relative', flexShrink: 0, width: AXIS_WIDTH }}
      >
        {ticks.map((tick, index) => (
          <Box
            key={index}
            sx={{
              position: 'absolute',
              right: 0,
              top: `${(y(tick) / HEIGHT) * 100}%`,
              transform: 'translateY(-50%)',
              fontSize: 10,
              lineHeight: 1,
              color: 'text.secondary',
              fontVariantNumeric: 'tabular-nums',
              whiteSpace: 'nowrap',
            }}
          >
            {tick}
          </Box>
        ))}
      </Box>
      <Box sx={{ position: 'relative', flexGrow: 1 }}>
        <Box
          component="svg"
          role="img"
          aria-label={`${label} trend`}
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          preserveAspectRatio="none"
          sx={{
            position: 'absolute',
            inset: 0,
            display: 'block',
            width: '100%',
            height: HEIGHT,
            color: `${color}.main`,
          }}
        >
          {target > 0 && (
            <line
              x1={0}
              x2={WIDTH}
              y1={y(target)}
              y2={y(target)}
              stroke="currentColor"
              strokeDasharray="2 2"
              strokeWidth={1}
              vectorEffect="non-scaling-stroke"
              opacity={0.35}
            />
          )}
          <polyline
            points={line}
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        </Box>
        <Box aria-hidden sx={{ position: 'absolute', inset: 0 }}>
          {points.map((value, index) => (
            <Box
              key={index}
              sx={{
                position: 'absolute',
                left: `${x(index)}%`,
                top: `${(y(value) / HEIGHT) * 100}%`,
                width: DOT_SIZE,
                height: DOT_SIZE,
                borderRadius: '50%',
                backgroundColor: `${color}.main`,
                border: '1px solid',
                borderColor: 'background.default',
                transform: 'translate(-50%, -50%)',
              }}
            />
          ))}
        </Box>
      </Box>
    </Box>
  );
}
