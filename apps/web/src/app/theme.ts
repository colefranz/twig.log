import { NUTRIENT_KEYS, type NutrientKey } from '@branz/contracts';
import {
  createTheme,
  alpha,
  darken,
  lighten,
  Palette,
  PaletteColor,
} from '@mui/material/styles';
import { fromEntries } from '../core/shared/typed-object';

// Palette tokens shared across the theme
const paletteTokens = {
  // Primary: Mossy Woodland Green (replaces neon mint #34D399)
  moss: '#6B9E78', // Desaturated lichen/fern green (Primary)
  mossLight: '#8FBC9A',
  mossDark: '#4D7A59',

  // Nutrient Accents (muted & warm so they harmonize with brown/moss)
  plum: '#A688C4', // Dusty Heather / Wild Plum
  ochre: '#D99B52', // Warm Cedar / Honey Ochre
  clay: '#C27D63', // Bark / Terracotta Clay
  sage: '#78A89A', // Muted River Sage
  wheat: '#C9B06A', // Sun-dried Wheat / Golden Barley
  olive: '#8FA35C', // Olive Leaf / Green Lentil
  stone: '#A6A9A1', // River Stone / Warm Mineral Grey
  rose: '#C88F96', // Rosehip / Dusty Berry

  // Earthy Dark Surfaces (warm peat/espresso-charcoal instead of cool slate)
  canvas: '#12110F', // Deep Peat / Dark Bark background
  surface: '#1C1A17', // Warm Loam Card
  ink: '#EFECE6', // Warm Parchment / Birch white
  inkMuted: '#9E978D', // Driftwood Taupe
  border: '#2E2A24', // Twigs / Dark Umber border
};

const nutrientColor = (main: string): PaletteColor => ({
  main,
  light: lighten(main, 0.2),
  dark: darken(main, 0.2),
  contrastText: paletteTokens.canvas,
});

const nutrientColorTokens: Record<NutrientKey, string> = {
  calories: paletteTokens.plum,
  protein: paletteTokens.sage,
  carbs: paletteTokens.ochre,
  fat: paletteTokens.wheat,
  fibre: paletteTokens.olive,
  salt: paletteTokens.stone,
  sugar: paletteTokens.rose,
};

const nutrientPalette = fromEntries(
  NUTRIENT_KEYS.map(
    (key) => [key, nutrientColor(nutrientColorTokens[key])] as const,
  ),
);

const inputAccent = (main: string) => ({
  '&:hover .MuiOutlinedInput-notchedOutline': {
    borderColor: alpha(main, 0.5),
  },
  '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
    borderColor: main,
    borderWidth: 1.5,
    boxShadow: `0 0 0 4px ${alpha(main, 0.1)}`,
  },
});

const outlinedButtonVariant = (main: string) => ({
  borderColor: alpha(main, 0.35),
  backgroundColor: alpha(main, 0.03),
  '&:hover': {
    borderColor: main,
    backgroundColor: alpha(main, 0.08),
  },
  '&:active': {
    backgroundColor: alpha(main, 0.12),
  },
});

export const theme = createTheme({
  palette: {
    mode: 'dark',
    ...nutrientPalette,
    primary: {
      main: paletteTokens.moss,
      light: paletteTokens.mossLight,
      dark: paletteTokens.mossDark,
      contrastText: '#12110F',
    },
    secondary: {
      main: paletteTokens.plum,
      contrastText: '#12110F',
    },
    success: {
      main: paletteTokens.sage,
    },
    warning: {
      main: paletteTokens.ochre,
    },
    info: {
      ...nutrientColor(paletteTokens.clay),
    },
    background: {
      default: paletteTokens.canvas,
      paper: paletteTokens.surface,
    },
    text: {
      primary: paletteTokens.ink,
      secondary: paletteTokens.inkMuted,
    },
    divider: paletteTokens.border,
  },

  shape: {
    borderRadius: 14,
  },

  typography: {
    fontFamily:
      'var(--nutrition-font-face), -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    h4: {
      fontWeight: 700,
      color: paletteTokens.ink,
    },
    h5: {
      fontWeight: 700,
    },
    h6: {
      fontWeight: 600,
    },
    subtitle1: {
      fontWeight: 600,
    },
    body1: {
      fontSize: '0.95rem',
      lineHeight: 1.5,
    },
    body2: {
      fontSize: '0.85rem',
      color: paletteTokens.inkMuted,
      fontVariantNumeric: 'tabular-nums',
    },
    button: {
      textTransform: 'none', // Kills the dated ALL-CAPS MUI default
      fontWeight: 600,
    },
  },

  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          backgroundColor: paletteTokens.canvas,
          color: paletteTokens.ink,
          WebkitFontSmoothing: 'antialiased',
        },
      },
    },

    // Cards & Containers: Soft elevation instead of harsh gray outlines
    MuiPaper: {
      defaultProps: {
        elevation: 0,
      },
      styleOverrides: {
        root: {
          backgroundImage: 'none',
          borderRadius: 16,
          border: `1px solid ${paletteTokens.border}`,
          boxShadow: '0 2px 12px rgba(24, 28, 26, 0.03)',
        },
        outlined: {
          border: `1px solid ${paletteTokens.border}`,
        },
      },
    },

    // Buttons
    MuiButton: {
      defaultProps: {
        disableElevation: true,
      },
      styleOverrides: {
        root: {
          borderRadius: 12,
          padding: '10px 18px',
          transition: 'all 0.2s cubic-bezier(0.2, 0, 0, 1)',
        },
        outlined: {
          borderColor: paletteTokens.border,
          backgroundColor: paletteTokens.surface,
        },
      },
      variants: [
        {
          props: { variant: 'contained', color: 'primary' },
          style: {
            '&:hover': {
              backgroundColor: paletteTokens.mossDark,
              transform: 'translateY(-1px)',
            },
          },
        },
        {
          props: { variant: 'outlined', color: 'primary' },
          style: outlinedButtonVariant(paletteTokens.moss),
        },
        {
          props: { variant: 'outlined', color: 'info' },
          style: outlinedButtonVariant(paletteTokens.clay),
        },
      ],
    },

    // Main Food Input Box: Clean white card feel with focus glow
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          backgroundColor: paletteTokens.surface,
          borderRadius: 16,
          boxShadow: '0 2px 10px rgba(24, 28, 26, 0.03)',
          '& .MuiOutlinedInput-notchedOutline': {
            borderColor: paletteTokens.border,
            transition: 'border-color 0.2s ease, box-shadow 0.2s ease',
          },
          '&.MuiInputBase-colorPrimary': inputAccent(paletteTokens.moss),
          '&.MuiInputBase-colorInfo': inputAccent(paletteTokens.clay),
        },
      },
    },

    // Nutrient Progress Bars: Thicker, rounded, modern pill tracks
    MuiLinearProgress: {
      styleOverrides: {
        root: {
          height: 8,
          borderRadius: 999,
          backgroundColor: alpha(paletteTokens.ink, 0.07),
        },
        bar: {
          borderRadius: 999,
        },
      },
    },

    // Subtle Icon Buttons (Edit, Delete, Date arrows)
    MuiIconButton: {
      styleOverrides: {
        root: {
          borderRadius: 10,
          color: paletteTokens.inkMuted,
          transition: 'all 0.15s ease',
          '&:hover': {
            backgroundColor: alpha(paletteTokens.moss, 0.08),
            color: paletteTokens.moss,
          },
        },
        colorPrimary: {
          color: paletteTokens.moss,
          '&:hover': {
            backgroundColor: alpha(paletteTokens.moss, 0.12),
            color: paletteTokens.mossLight,
          },
        },
      },
    },

    MuiChip: {
      styleOverrides: {
        label: {
          fontSize: '0.8rem', // or ...theme.typography.caption
          fontWeight: 500,
        },
      },
    },

    // Segmented controls: moss fill for the active option
    MuiToggleButton: {
      styleOverrides: {
        root: {
          borderColor: paletteTokens.border,
          color: paletteTokens.inkMuted,
          '&.Mui-selected': {
            backgroundColor: paletteTokens.moss,
            color: paletteTokens.canvas,
            borderColor: paletteTokens.moss,
            '&:hover': {
              backgroundColor: paletteTokens.mossDark,
            },
          },
        },
      },
    },
  },
});

export type ThemeColor = {
  [K in keyof Palette]: Palette[K] extends PaletteColor ? K : never;
}[keyof Palette];

type NutrientColorOverrides = Record<NutrientKey, true>;
type NutrientPalette = Record<NutrientKey, PaletteColor>;
type NutrientPaletteOptions = Partial<NutrientPalette>;

declare module '@mui/material/styles' {
  interface Palette extends NutrientPalette {}
  interface PaletteOptions extends NutrientPaletteOptions {}
}

declare module '@mui/material/Button' {
  interface ButtonPropsColorOverrides extends NutrientColorOverrides {}
}

declare module '@mui/material/ButtonGroup' {
  interface ButtonGroupPropsColorOverrides extends NutrientColorOverrides {}
}

declare module '@mui/material/Chip' {
  interface ChipPropsColorOverrides extends NutrientColorOverrides {}
}

declare module '@mui/material/LinearProgress' {
  interface LinearProgressPropsColorOverrides extends NutrientColorOverrides {}
}

declare module '@mui/material/TextField' {
  interface TextFieldPropsColorOverrides extends NutrientColorOverrides {}
}

declare module '@mui/material/Typography' {
  interface TypographyPropsColorOverrides extends NutrientColorOverrides {}
}
