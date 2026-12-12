'use client';

import { Box } from '@mui/material';

const basePath = (process.env.NEXT_PUBLIC_BASE_PATH ?? '').replace(/\/$/, '');

interface BrandMarkProps {
  readonly size?: number;
  readonly alt?: string;
}

export function BrandMark({ size = 96, alt = 'twig.log' }: BrandMarkProps) {
  return (
    <Box
      component="img"
      src={`${basePath}/twiglog-icon.svg`}
      alt={alt}
      width={size}
      height={size}
      draggable={false}
      sx={{
        display: 'block',
        width: size,
        height: size,
        borderRadius: `${Math.round(size * 0.22)}px`,
        border: 1,
        borderColor: 'divider',
        boxShadow: 2,
      }}
    />
  );
}
