'use client';

import { Box, Stack, Typography } from '@mui/material';
import type { NutrientKey, TargetRange } from '@branz/contracts';
import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import type { TrendPoint, TrendSlot } from '@/core/trends';

interface TrendChartProps {
  points: readonly TrendPoint[];
  slots: readonly TrendSlot[];
  targetRange: TargetRange;
  targetStep: number;
  label: string;
  color: NutrientKey;
  formatValue: (value: number) => string;
  formatRange: (range: TargetRange) => string;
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

function nearestPoint(points: readonly TrendPoint[], slot: number): TrendPoint {
  return points.reduce((best, point) =>
    Math.abs(point.slot - slot) < Math.abs(best.slot - slot) ? point : best,
  );
}

const WIDTH = 100;
const HEIGHT = 120;
const VERTICAL_PADDING = 8;
const DOT_SIZE = 10;
const TICK_INTERVALS = 4;
const AXIS_WIDTH = 24;
const MAX_LABELS = 7;
const LABEL_HEIGHT = 14;

export function TrendChart({
  points,
  slots,
  targetRange,
  targetStep,
  label,
  color,
  formatValue,
  formatRange,
}: TrendChartProps) {
  const plotRef = useRef<HTMLDivElement>(null);
  const [activeSlot, setActiveSlot] = useState<number | null>(null);

  useEffect(() => {
    if (activeSlot === null) {
      return;
    }

    const dismiss = (event: PointerEvent) => {
      if (!plotRef.current?.contains(event.target as Node)) {
        setActiveSlot(null);
      }
    };

    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, [activeSlot]);

  if (points.length === 0) {
    return (
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          height: HEIGHT + LABEL_HEIGHT,
        }}
      >
        <Typography variant="body2" color="text.secondary">
          No data in this range
        </Typography>
      </Box>
    );
  }

  const hasTarget = targetRange.max > 0;
  const values = points.map((point) => point.value);
  const plotted = hasTarget
    ? [...values, targetRange.min, targetRange.max]
    : values;
  const lowest = Math.min(...plotted);
  const highest = Math.max(...plotted);
  const padding = hasTarget
    ? targetRange.max * 0.1
    : Math.max(1, highest * 0.1);
  const paddedMin = Math.max(0, lowest - padding);
  const paddedMax = highest + padding;
  const step = niceStep(paddedMax - paddedMin, hasTarget ? targetStep : 1);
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

  const slotCount = slots.length;
  const x = (slot: number) =>
    slotCount <= 1 ? WIDTH / 2 : (slot / (slotCount - 1)) * WIDTH;
  const y = (value: number) =>
    HEIGHT -
    VERTICAL_PADDING -
    ((value - axisMin) / span) * (HEIGHT - VERTICAL_PADDING * 2);
  const line = points
    .map((point) => `${x(point.slot)},${y(point.value)}`)
    .join(' ');

  const labelStep = Math.max(1, Math.ceil((slotCount - 1) / (MAX_LABELS - 1)));
  const labelIndices = Array.from(slots.keys()).filter(
    (index) => index % labelStep === 0 || index === slotCount - 1,
  );
  const labelAnchor = (index: number) =>
    index === 0 ? '0%' : index === slotCount - 1 ? '-100%' : '-50%';

  const activePoint =
    activeSlot === null
      ? undefined
      : points.find((point) => point.slot === activeSlot);
  const activeLeft = activePoint ? x(activePoint.slot) : 0;
  const activeTop = activePoint ? y(activePoint.value) : 0;
  const activeAnchor =
    activePoint?.slot === 0
      ? '0%'
      : activePoint?.slot === slotCount - 1
        ? '-100%'
        : '-50%';
  const activeTransform = `translate(${activeAnchor}, ${
    activeTop / HEIGHT < 0.35 ? '8px' : 'calc(-100% - 8px)'
  })`;

  const selectNearest = (event: ReactPointerEvent<HTMLDivElement>) => {
    const rect = plotRef.current?.getBoundingClientRect();
    if (!rect) {
      return;
    }

    const ratio =
      rect.width === 0 ? 0 : (event.clientX - rect.left) / rect.width;
    const slot = slotCount <= 1 ? 0 : Math.round(ratio * (slotCount - 1));
    const clamped = Math.min(Math.max(slot, 0), slotCount - 1);

    setActiveSlot(nearestPoint(points, clamped).slot);
  };

  const clearPointer = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'touch') {
      setActiveSlot(null);
    }
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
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
            {hasTarget && (
              <>
                <rect
                  x={0}
                  y={y(targetRange.max)}
                  width={WIDTH}
                  height={Math.max(0, y(targetRange.min) - y(targetRange.max))}
                  fill="currentColor"
                  opacity={0.12}
                />
                <line
                  x1={0}
                  x2={WIDTH}
                  y1={y(targetRange.max)}
                  y2={y(targetRange.max)}
                  stroke="currentColor"
                  strokeDasharray="5 3"
                  strokeWidth={2}
                  vectorEffect="non-scaling-stroke"
                  opacity={0.75}
                />
                {targetRange.min > 0 && targetRange.min !== targetRange.max && (
                  <line
                    x1={0}
                    x2={WIDTH}
                    y1={y(targetRange.min)}
                    y2={y(targetRange.min)}
                    stroke="currentColor"
                    strokeDasharray="5 3"
                    strokeWidth={2}
                    vectorEffect="non-scaling-stroke"
                    opacity={0.75}
                  />
                )}
              </>
            )}
            {activePoint && (
              <line
                x1={x(activePoint.slot)}
                x2={x(activePoint.slot)}
                y1={0}
                y2={HEIGHT}
                stroke="currentColor"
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
            {points.map((point) => (
              <Box
                key={point.slot}
                sx={{
                  position: 'absolute',
                  left: `${x(point.slot)}%`,
                  top: `${(y(point.value) / HEIGHT) * 100}%`,
                  width: point.slot === activeSlot ? DOT_SIZE + 4 : DOT_SIZE,
                  height: point.slot === activeSlot ? DOT_SIZE + 4 : DOT_SIZE,
                  borderRadius: '50%',
                  backgroundColor: `${color}.main`,
                  border: '1px solid',
                  borderColor: 'background.default',
                  transform: 'translate(-50%, -50%)',
                  transition: 'width 120ms ease, height 120ms ease',
                }}
              />
            ))}
          </Box>
          <Box
            ref={plotRef}
            onPointerMove={selectNearest}
            onPointerDown={selectNearest}
            onPointerLeave={clearPointer}
            onPointerCancel={() => setActiveSlot(null)}
            sx={{ position: 'absolute', inset: 0, cursor: 'crosshair' }}
          />
          {activePoint && (
            <Box
              sx={{
                position: 'absolute',
                left: `${activeLeft}%`,
                top: `${(activeTop / HEIGHT) * 100}%`,
                transform: activeTransform,
                zIndex: 2,
                pointerEvents: 'none',
                bgcolor: 'background.paper',
                border: '1px solid',
                borderColor: 'divider',
                borderRadius: 1,
                px: 1,
                py: 0.75,
                boxShadow: 2,
                textAlign: 'center',
                whiteSpace: 'nowrap',
              }}
            >
              <Stack direction="column" spacing={0.5}>
                <Box
                  sx={{
                    fontSize: 10,
                    lineHeight: 1.2,
                    color: 'text.secondary',
                  }}
                >
                  {slots[activePoint.slot].title}
                </Box>
                <Box
                  sx={{
                    fontSize: 12,
                    fontWeight: 700,
                    lineHeight: 1.3,
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {formatValue(activePoint.value)}
                </Box>
                {hasTarget && (
                  <Box
                    sx={{
                      fontSize: 10,
                      lineHeight: 1.2,
                      color: 'text.secondary',
                    }}
                  >
                    Target {formatRange(targetRange)}
                  </Box>
                )}
              </Stack>
            </Box>
          )}
        </Box>
      </Box>
      <Box sx={{ display: 'flex', gap: 1, height: LABEL_HEIGHT }}>
        <Box sx={{ flexShrink: 0, width: AXIS_WIDTH }} />
        <Box sx={{ position: 'relative', flexGrow: 1 }}>
          {labelIndices.map((index) => (
            <Box
              key={index}
              sx={{
                position: 'absolute',
                left: `${x(index)}%`,
                transform: `translateX(${labelAnchor(index)})`,
                fontSize: 10,
                lineHeight: `${LABEL_HEIGHT}px`,
                color: 'text.secondary',
                whiteSpace: 'nowrap',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {slots[index].label}
            </Box>
          ))}
        </Box>
      </Box>
    </Box>
  );
}
