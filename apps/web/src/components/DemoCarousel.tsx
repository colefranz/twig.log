'use client';

import {
  ChevronLeft as ChevronLeftIcon,
  ChevronRight as ChevronRightIcon,
} from '@mui/icons-material';
import { Box, IconButton, Stack, Typography } from '@mui/material';
import { useReducedMotion } from 'motion/react';
import { useCallback, useRef, useState, type KeyboardEvent } from 'react';

const basePath = (process.env.NEXT_PUBLIC_BASE_PATH ?? '').replace(/\/$/, '');

interface DemoSlide {
  readonly src: string;
  readonly alt: string;
  readonly caption: string;
}

const SLIDES: readonly DemoSlide[] = [
  {
    src: '/screenshots/meal-input.webp',
    alt: 'Logging a meal by describing it in plain language',
    caption: 'Describe a meal in plain language',
  },
  {
    src: '/screenshots/meal-log.webp',
    alt: 'A day of logged meals grouped by hour',
    caption: 'Review and edit what was logged',
  },
  {
    src: '/screenshots/trends.webp',
    alt: 'Charts trending calories and nutrients over time',
    caption: 'Spot trends over time',
  },
  {
    src: '/screenshots/catalog.webp',
    alt: 'A searchable catalog of saved foods',
    caption: 'Save foods to your catalog',
  },
];

export function DemoCarousel() {
  const trackRef = useRef<HTMLDivElement>(null);
  const reduceMotion = useReducedMotion();
  const [activeIndex, setActiveIndex] = useState(0);

  const scrollToIndex = useCallback(
    (index: number) => {
      const track = trackRef.current;
      if (!track) return;

      track.scrollTo({
        left: index * track.clientWidth,
        behavior: reduceMotion ? 'auto' : 'smooth',
      });
    },
    [reduceMotion],
  );

  const handleScroll = () => {
    const track = trackRef.current;
    if (!track) return;

    setActiveIndex(Math.round(track.scrollLeft / track.clientWidth));
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;

    event.preventDefault();
    const offset = event.key === 'ArrowLeft' ? -1 : 1;
    const nextIndex = Math.min(
      SLIDES.length - 1,
      Math.max(0, activeIndex + offset),
    );
    scrollToIndex(nextIndex);
  };

  const activeSlide = SLIDES[activeIndex] ?? SLIDES[0];

  return (
    <Stack spacing={1.5}>
      <Box
        ref={trackRef}
        onScroll={handleScroll}
        onKeyDown={handleKeyDown}
        role="group"
        aria-roledescription="carousel"
        aria-label="twig.log demo screenshots"
        tabIndex={0}
        sx={{
          display: 'flex',
          overflowX: 'auto',
          scrollSnapType: 'x mandatory',
          scrollbarWidth: 'none',
          '&::-webkit-scrollbar': { display: 'none' },
          borderRadius: 3,
          outlineOffset: 4,
        }}
      >
        {SLIDES.map((slide, index) => (
          <Box
            key={slide.src}
            role="group"
            aria-roledescription="slide"
            aria-label={`${index + 1} of ${SLIDES.length}`}
            sx={{
              flex: '0 0 100%',
              scrollSnapAlign: 'center',
              display: 'flex',
              justifyContent: 'center',
              px: 1,
            }}
          >
            <Box
              sx={{
                width: 'min(66vw, 260px)',
                aspectRatio: '976 / 2048',
                overflow: 'hidden',
                borderRadius: 1.5,
                border: 1,
                borderColor: 'divider',
                backgroundColor: 'common.black',
              }}
            >
              <Box
                component="img"
                src={`${basePath}${slide.src}`}
                alt={slide.alt}
                loading={index === 0 ? 'eager' : 'lazy'}
                decoding="async"
                draggable={false}
                sx={{
                  display: 'block',
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                }}
              />
            </Box>
          </Box>
        ))}
      </Box>

      <Stack
        direction="row"
        spacing={1}
        sx={{ alignItems: 'center', justifyContent: 'center' }}
      >
        <IconButton
          size="small"
          aria-label="Previous screenshot"
          disabled={activeIndex === 0}
          onClick={() => scrollToIndex(activeIndex - 1)}
        >
          <ChevronLeftIcon />
        </IconButton>

        {SLIDES.map((slide, index) => (
          <Box
            key={slide.src}
            component="button"
            type="button"
            aria-label={`Show screenshot ${index + 1}: ${slide.caption}`}
            aria-current={index === activeIndex}
            onClick={() => scrollToIndex(index)}
            sx={{
              p: 0,
              width: 8,
              height: 8,
              border: 0,
              borderRadius: '50%',
              cursor: 'pointer',
              backgroundColor:
                index === activeIndex ? 'primary.main' : 'action.disabled',
              transition: 'background-color 150ms',
            }}
          />
        ))}

        <IconButton
          size="small"
          aria-label="Next screenshot"
          disabled={activeIndex === SLIDES.length - 1}
          onClick={() => scrollToIndex(activeIndex + 1)}
        >
          <ChevronRightIcon />
        </IconButton>
      </Stack>

      <Typography
        variant="body2"
        color="text.secondary"
        aria-live="polite"
        sx={{ textAlign: 'center' }}
      >
        {activeSlide?.caption}
      </Typography>
    </Stack>
  );
}
